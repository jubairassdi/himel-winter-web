@echo off
chcp 65001 >nul
title HIMEL Winter Clothing Store - সার্ভার
color 0b

echo ========================================================
echo   হিমেল শীতকালীন পোশাক শপ (Winter Clothing Store)
echo ========================================================
echo.
echo [১/৩] পরিবেশ ও নির্ভরতা পরীক্ষা করা হচ্ছে...

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] আপনার কম্পিউটারে Node.js ইনস্টল করা নেই!
    echo অনুগ্রহ করে https://nodejs.org থেকে Node.js ইনস্টল করে আবার চালু করুন।
    pause
    exit /b
)

if not exist "%~dp0backend\node_modules\" (
    echo [২/৩] প্রয়োজনীয় প্যাকেজ ইনস্টল করা হচ্ছে (অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন)...
    cd /d "%~dp0backend"
    call npm install
    cd /d "%~dp0"
)

echo [৩/৩] শীতের পোশাকের ওয়েবসাইট চালু করা হচ্ছে...
echo.
echo --------------------------------------------------------
echo কাস্টমার স্টোর:    http://localhost:5000
echo এডমিন ড্যাশবোর্ড:  http://localhost:5000/admin.html
echo --------------------------------------------------------
echo.
echo আপনার ব্রাউজারে স্বয়ংক্রিয়ভাবে ওয়েবসাইট খুলে দেওয়া হচ্ছে...
start http://localhost:5000

cd /d "%~dp0backend"
node --experimental-sqlite server.js
pause
