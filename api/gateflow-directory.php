<?php

use App\Http\Controllers\Api\GateflowDirectoryController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:web', 'throttle:120,1,gateflow-directory'])->group(function () {
    Route::get('/api/clients', [GateflowDirectoryController::class, 'index']);
    Route::get('/api/clients/{id}', [GateflowDirectoryController::class, 'show'])->whereNumber('id');
});
