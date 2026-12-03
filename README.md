# Availability Solver Pro (Web App)

تطبيق ويب لتحليل وحل مشاكل الـ Availability، ومقارنة تيكتات `SA = Yes`، وحساب الـ `Losses`، ومتابعة مواقع `Hoi Gen sites`، وتحليل مدة البطاريات (`Power / Generator`).

## خطوات الرفع والنشر على GitHub Pages

1. أنشئ Repository جديد على GitHub.
2. ارفع جميع ملفات هذا الفولدر (`availability-solver-web`) إلى الـ Repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Availability Solver Web"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
3. من إعدادات الـ Repository على GitHub:
   - افتح **Settings** → **Pages**
   - في **Build and deployment → Source** اختر **GitHub Actions**
   - سيتم بناء ونشر الموقع تلقائياً خلال دقيقة واحدة وسيظهر لك رابط الموقع المباشر.

## التشغيل محلياً (Local Development)

```bash
npm install
npm run dev
```

## البناء للإنتاج (Production Build)

```bash
npm install
npm run build
```
