# FIFA 27 — Android APK hazırlamaq

Bu layihə Capacitor ilə Android WebView tətbiqinə çevrilməyə hazırlanıb. APK faylı bu ZIP-in içində hazır deyil; GitHub Actions onu buludda quracaq.

## Telefonda APK almaq
1. ZIP-i çıxart.
2. GitHub-da yeni, boş repository yarat (məsələn `fifa-27-android`).
3. ZIP-dən çıxan BÜTÜN fayl və qovluqları repository-nin əsas qovluğuna yüklə. `.github/workflows/build-android.yml` faylının da yükləndiyinə əmin ol.
4. GitHub repository-də **Actions** bölməsinə keç.
5. **Build FIFA 27 Android APK** workflow-nu aç və **Run workflow** düyməsini bas.
6. Build bitdikdə həmin run səhifəsinin aşağısındakı **Artifacts** hissəsindən `FIFA-27-debug-APK` faylını endir.
7. ZIP-i aç, `app-debug.apk` faylını Android-də quraşdır. Lazım gələrsə, brauzerə/fayl menecerinə “unknown apps install” icazəsi ver.

## Qeyd
- Bu, test üçün imzalanmamış debug APK-dır. Play Store üçün ayrıca release signing tələb olunur.
- Oyun internetdən yüklənən resurs/API tələb edirsə, həmin funksiyalar internet bağlantısı olmadan işləməyə bilər.
- Gemini/API açarını APK daxilində saxlamaq təhlükəsiz deyil. İstehsal versiyasında açarı server tərəfdə qorumaq lazımdır.
- Workflow Android layihəsini hər build zamanı yaradır; ayrıca Android Studio tələb olunmur.
