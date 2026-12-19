<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GateflowTenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

final class GateflowDirectoryController extends Controller
{
    private function registry(Request $request)
    {
        $actor = $request->user('web');
        abort_unless($actor && $actor->is_active && $actor->platformRole?->is_active
            && $actor->platformRole->role_code === 'SUPER_ADMIN', 403);

        return DB::table('gateflow_clients')->select([
            'id', 'name', 'email', 'database_name', 'state', 'is_active', 'created_at',
        ]);
    }

    public function index(Request $request)
    {
        $query = $this->registry($request);
        $input = $request->validate([
            'q' => 'nullable|string|max:120',
            'filter' => 'sometimes|in:all,enabled,incomplete,suspended',
            'sort' => 'sometimes|in:newest,oldest,name',
            'page' => 'sometimes|integer|min:1|max:10000000',
            'size' => 'sometimes|in:10,25,50',
        ]);
        $counts = (clone $query)->select(DB::raw("COUNT(*) AS total,
            COUNT(CASE WHEN is_active = 1 THEN 1 END) AS enabled,
            COUNT(CASE WHEN state <> 'ready' THEN 1 END) AS incomplete,
            COUNT(CASE WHEN is_active = 0 THEN 1 END) AS suspended"))->first();
        $counts = array_map('intval', (array) $counts);
        $counts['all'] = $counts['total'];
        $filter = $input['filter'] ?? 'all';
        if ($filter === 'incomplete') {
            $query->where('state', '<>', 'ready');
        } elseif ($filter !== 'all') {
            $query->where('is_active', $filter === 'enabled');
        }
        $term = trim($input['q'] ?? '');
        if ($term !== '') {
            $query->where(function ($sub) use ($term) {
                foreach (['name','email','database_name'] as $column) {
                    $sub->orWhereRaw("LOCATE(?, `$column`) > 0", [$term]);
                }
                if (preg_match('/^(?:GF-)?0*([1-9][0-9]{0,17})$/iD', $term, $m)) {
                    $sub->orWhere('id', $m[1]);
                }
            });
        }
        $sort = $input['sort'] ?? 'newest';
        if ($sort === 'name') $query->orderBy('name');
        $query->orderBy('id', $sort === 'newest' ? 'desc' : 'asc');
        $size = (int) ($input['size'] ?? 10);
        $total = $query->count();
        $page = min((int) ($input['page'] ?? 1), max(1, (int) ceil($total / $size)));
        $data = $query->forPage($page, $size)->get();
        return response()->json(compact('counts','total','page','data'))->header('Cache-Control','private, no-store');
    }

    public function show(Request $request, GateflowTenant $tenants, string $id)
    {
        $client = $this->registry($request)->where('id', $id)->first();
        abort_unless($client, 404);
        $admin = null;
        if ($client->state === 'ready') {
            try {
                $row = $tenants->users($client)->where('email', $client->email)
                    ->where('role_code', 'CLIENT_ADMIN')
                    ->first(['must_change_password','activation_expires_at','last_login_at','is_active']);
                if ($row) {
                    $expires = (int) $row->activation_expires_at;
                    $admin = [
                        'activation' => !$row->must_change_password ? 'Activated' :
                            (!$expires ? 'Unknown' : ($expires <= time() ? 'Expired' : 'Pending')),
                        'enabled' => (bool) $row->is_active,
                        'last_login_at' => $row->last_login_at,
                    ];
                }
            } catch (\PDOException|\LogicException $e) {
                Log::warning('Gateflow admin lookup failed', ['client_id'=>$client->id]);
            }
        }
        return response()->json(['data'=>$client, 'admin'=>$admin, 'timezone'=>config('app.timezone')])
            ->header('Cache-Control','private, no-store');
    }
}
