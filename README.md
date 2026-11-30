# منصة سعدي الحايك — سيرفر ماينكرافت بيدروك + لوحة تحكم Vercel

## محتويات المشروع
- `index.html`: واجهة التحكم الموحدة بهوية موقع سعدي الحايك (تسجيل دخول المسؤول `admin` واللاعبين `12345678`).
- `api/login.js`: التحقق من الصلاحيات وإصدار جلسة الدخول.
- `api/server.js`: تشغيل/إيقاف GitHub Codespaces ورفع وحذف المودات.
- `.devcontainer/devcontainer.json` و `scripts/`: إعداد وتشغيل سيرفر ماينكرافت بيدروك + Playit.gg تلقائياً مع إيقاف تلقائي بعد 15 دقيقة من خروج اللاعبين.

## المتغيرات المطلوبة في Vercel (Environment Variables)
1. `GITHUB_TOKEN`: مفتاح Personal Access Token بصلاحيات `repo` و `codespace`.
2. `GITHUB_REPO`: اسم المستودع بصيغة `username/repo-name`.
3. `ADMIN_USER`: `admin`
4. `ADMIN_PASS`: كلمة السر الخاصة بك كمسؤول.
5. `PLAYER_USER`: `12345678`
6. `PLAYER_PASS`: `12345678`
7. `SERVER_ADDRESS`: عنوان السيرفر من موقع Playit.gg.
