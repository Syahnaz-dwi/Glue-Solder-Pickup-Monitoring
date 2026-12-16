<?php

use App\Http\Controllers\BarcodeScanController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\PickupController;
use App\Http\Controllers\PickupImportController;
use App\Http\Controllers\SummaryController;
use Illuminate\Support\Facades\Route;

Route::get('/employees/{badge}', [EmployeeController::class, 'show']);
Route::post('/scans', [BarcodeScanController::class, 'store']);
Route::post('/pickups/import', [PickupImportController::class, 'store']);
Route::apiResource('pickups', PickupController::class);
Route::get('/dashboard', [SummaryController::class, 'dashboard']);
Route::get('/reports', [SummaryController::class, 'reports']);
