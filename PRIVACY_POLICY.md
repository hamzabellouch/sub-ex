# Privacy Policy - SUB

Last Updated: December 4, 2026


### 0. Rule 0: Disclaimer on Modified Builds, External Packages & Unofficial Forks:

- **Original Source Integrity:** This privacy policy, safety guarantees, and security features apply strictly and exclusively to the official, unmodified extension binaries and source code distributed directly through this official repository ([hamzabellouch/sub-ex](https://github.com/hamzabellouch/sub-ex)) and its verified official releases.
- **Zero Liability for Modified / External Builds:** We (the publisher and maintainer) assume **no responsibility or liability whatsoever** for any modified extensions, third-party forks, repackaged `.crx` / `.xpi` / `.zip` archives, unofficial distribution channels, or altered projects not originating directly from this official repository. Any installation or use of modified, tampered, or third-party builds is entirely at your own risk, and the publisher assumes no responsibility for any consequences, damages, security compromises, or data breaches that may occur.


### 1. Executive Summary & Overview:

SUB is a lightweight browser extension engineered to provide real-time live video subtitle translation across web videos (YouTube, LinkedIn, Facebook, and HTML5 video players). The extension operates with a strong commitment to user privacy, minimal data handling, and local preference control.

#### Core Privacy Commitment:
SUB stores all user preferences **100% locally on your device** (`chrome.storage`). We do **not** collect, store, log, share, or sell your browsing history, watched video lists, personal information, IP addresses, or device fingerprints to analytics providers, advertising networks, or third-party data brokers.


### 2. Information Processed & Network Translation:

To deliver real-time subtitle translation, SUB processes data strictly for active subtitle rendering:

- **Local Preferences Persistence:** Your selected target language, font size, background opacity, subtitle style, and display mode are saved strictly locally in your browser's sandboxed storage (`storage`).
- **On-Demand Caption Translation:** When SUB is actively running on a video, extracted caption text snippets are sent directly from your browser over HTTPS (`credentials: 'omit'`) to public Google Translate endpoints (`translate.googleapis.com`, `translate.google.com`, `clients5.google.com`) solely to return the translated subtitle text.
- **In-Memory Translation Cache:** Recent caption translations (up to 500 entries) are cached temporarily in volatile browser memory (RAM) to reduce redundant network requests and improve responsiveness, and are cleared when the page/worker unloads.
- **No Browsing Activity Monitoring:** SUB does not monitor, record, or transmit your general browsing history, search queries, or form entries.


### 3. Permissions Used & Their Purposes:

SUB adheres to the principle of least privilege, requesting only the permissions required for real-time video subtitle translation:

**A. Active Tab (`activeTab`)**
- **Purpose:** Enables the extension to interact with the active browser tab when you start or stop subtitles from the popup.

**B. Storage (`storage`)**
- **Purpose:** Saves your subtitle language, font size, opacity, style, and display preferences locally on your device.

**C. Scripting (`scripting`)**
- **Purpose:** Allows activating and coordinating subtitle translation scripts cleanly on the active video tab.

**D. Content Scripts & Host Permissions (`<all_urls>`)**
- **Purpose:** Allows SUB to detect video players and render the live subtitle overlay across supported websites (YouTube, LinkedIn, Facebook, and general HTML5 video pages).

**E. Browser Specific Settings (Firefox Gecko ID: `sub-translator@extension.local`)**
- **Purpose:** Required by Mozilla Firefox for add-on identification, sandboxing, and Manifest V3 compliance.


### 4. Safety & Content Handling Policy:

SUB complies with modern web extension security, sandbox, and Content Security Policy standards:

- **Strict Content Security Policy:** Extension pages enforce `script-src 'self'; object-src 'self'`. All runtime code (`popup.js`, `background.js`, `content.js`, `free-translator.js`, `storage.js`) is bundled locally within the extension archive.
- **Zero Telemetry or Tracking:** The extension contains no analytics backends, telemetry servers, or tracking beacons.
- **Clean & Non-Intrusive Overlay:** Subtitle overlays are rendered in scoped containers without interfering with video playback controls or page forms.


### 5. Data Sharing, Analytics & Advertising:

- **No Data Sharing or Selling:** Zero user profiles, watching history, or personal data are collected or sold.
- **No Third-Party Analytics / Telemetry:** SUB contains no Google Analytics, Firebase, or behavioral tracking SDKs.
- **No Advertisements:** SUB is entirely ad-free, non-commercial, and contains no affiliate links.


### 6. Data Retention & Lifecycle:

- **Zero External Account or Server Storage:** SUB operates without user accounts or developer-hosted backend servers.
- **Complete Local Removal:** Uninstalling or removing SUB from your browser immediately stops all script execution and clears all locally stored subtitle preferences.


### 7. Managing Permissions & User Rights:

You maintain total control over SUB. You may review, disable, or remove the extension at any time:

- **Chromium Browsers (Chrome, Edge, Brave, Opera, Vivaldi):** Navigate to `chrome://extensions/` (or `edge://extensions/`), locate **SUB**, and toggle it off or click **Remove**.
- **Mozilla Firefox:** Navigate to `about:addons` > **Extensions**, locate **SUB**, and choose **Disable** or **Remove**.


### 8. Contact & Support:

If you have any questions, feedback, or concerns regarding this Privacy Policy or the security of SUB, please contact:  
**Email:** hamzabellouchcontact@gmail.com  
**GitHub:** [https://github.com/hamzabellouch/sub-ex](https://github.com/hamzabellouch/sub-ex)


-------------------------------------------



# سياسة الخصوصية - SUB

آخر تحديث: ٤ ديسمبر ٢٠٢٦


### ٠. القاعدة رقم ٠: إخلاء المسؤولية عن الإضافات المعدلة والحزم الخارجية والمشاريع المشتقة:

* **سلامة المصدر الأصلي:** تنطبق سياسة الخصوصية، وضمانات الأمان، والميزات المذكورة في هذه الوثيقة حصرياً وصراحةً على الإصدارات الرسمية غير المعدلة من الإضافة والشفرة المصدرية المنشورة مباشرة عبر هذا المستودع الأصلي المعتمد ([hamzabellouch/sub-ex](https://github.com/hamzabellouch/sub-ex)) وصفحة إصداراته الرسمية فقط.
* **إخلاء المسؤولية التام عن الحزم المشتقة أو المعدلة:** نحن (الناشر والمطور) **لا نتحمل أي مسؤولية أو التزام قانوني من أي نوع** عن أي نسخ معدلة، أو حزم خارجية غير رسمية بصيغ (`.crx` / `.xpi` / `.zip`)، أو مشاريع مشتقة تم التلاعب بها ولم تصدر مباشرة من هذا المستودع. استخدامك لأي نسخ خارجية يكون بالكامل على مسؤوليتك الشخصية دون أي مسؤولية على الناشر عن أي أضرار أو انتهاكات قد تنشأ عن ذلك.


### ١. الملخص التنفيذي ونطاق العمل:

إضافة SUB هي أداة متصفح خفيفة مصممة لتوفير ترجمة فورية ومباشرة لترجمات الفيديو (Subtitles) على الويب (مثل YouTube وLinkedIn وFacebook ومشغلات HTML5)، مع الالتزام الصارم بحماية الخصوصية وتقليل تبادل البيانات إلى الحد الأدنى الضروري.

#### التزام الخصوصية الجوهري:
تخزن إضافة SUB جميع تفضيلات المستخدم **محلياً بنسبة ١٠٠٪ على جهازك** (`chrome.storage`). نحن **لا نجمع**، ولا نخزن، ولا نسجل، ولا نشارك، ولا نبيع سجل تصفحك، أو قائمة الفيديوهات التي تشاهدها، أو بياناتك الشخصية، أو عناوين IP لأي جهات تحليلية أو شبكات إعلانية أو أطراف ثالثة.


### ٢. البيانات والمعالجة والترجمة الفورية:

لتقديم خدمة ترجمة الفيديو الفورية، تتعامل الإضافة مع البيانات فقط لغرض عرض الترجمة:

* **حفظ التفضيلات محلياً:** يتم حفظ اللغة المستهدفة، وحجم الخط، وشفافية الخلفية، ونمط العرض محلياً فقط داخل مساحة التخزين المعزولة للمتصفح (`storage`).
* **الترجمة الفورية لنصوص الترجمة:** عند تفعيل SUB على فيديو، يتم إرسال مقاطع النص المستخرجة فقط مباشرة من متصفحك عبر HTTPS (مع `credentials: 'omit'` ودون إرسال ملفات تعريف الارتباط) إلى نقاط نهاية Google Translate العامة (`translate.googleapis.com`، `translate.google.com`، `clients5.google.com`) لغرض إرجاع النص المترجم فقط.
* **الذاكرة المؤقتة للترجمة:** يتم حفظ الترجمات الحديثة مؤقتاً في الذاكرة العشوائية (RAM) بحد أقصى 500 عبارة لتسريع العرض وتقليل الطلبات المتكررة، ويتم مسحها تلقائياً عند إغلاق الصفحة.
* **عدم مراقبة نشاط التصفح:** لا تراقب الإضافة سجل تصفحك أو استعلامات البحث أو البيانات المدخلة في النماذج.


### ٣. الأذونات المستخدمة وأسبابها:

تلتزم الإضافة بمبدأ الحد الأدنى من الأذونات:

**أ. التبويب النشط (`activeTab`)**
* **الغرض:** تمكين الإضافة من التفاعل مع التبويب النشط عند بدء أو إيقاف الترجمة من النافذة المنبثقة.

**ب. التخزين (`storage`)**
* **الغرض:** حفظ تفضيلات اللغة وحجم الخط والشفافية ونمط الترجمة محلياً على جهازك.

**ج. حقن السكربتات (`scripting`)**
* **الغرض:** تفعيل وتنسيق سكربتات ترجمة الفيديو بشكل آمن داخل التبويب النشط.

**د. نصوص المحتوى وأذونات المضيف (`<all_urls>`)**
* **الغرض:** تمكين SUB من اكتشاف مشغلات الفيديو وعرض طبقة الترجمة الفورية على المواقع المدعومة (مثل YouTube وLinkedIn وFacebook وصفحات HTML5).

**هـ. معرف موزيلا فايرفوكس (`sub-translator@extension.local`)**
* **الغرض:** مطلوب من قبل متصفح فايرفوكس لتعريف الإضافة وضمان توافقها الكامل مع بيئة ومعايير Manifest V3.


### ٤. سياسة الأمان ومحاصرة البيانات:

* **سياسة أمان محتوى صارمة (CSP):** تطبق صفحات الإضافة `script-src 'self'; object-src 'self'`، وجميع ملفات الشفرة (`popup.js`, `background.js`, `content.js`, `free-translator.js`, `storage.js`) محزمة محلياً داخل الإضافة.
* **انعدام التتبع والتحليلات:** لا تمتلك الإضافة أي خوادم تحليلات أو نقاط نهاية لتجميع البيانات (Zero Telemetry).
* **تكامل آمن مع الصفحة:** يتم عرض طبقة الترجمة في حاوية معزولة دون التأثير على أزرار تشغيل الفيديو أو نماذج الصفحة.


### ٥. مشاركة البيانات والإعلانات:

* **انعدام المشاركة أو البيع:** لا يتم جمع أو بيع أو مشاركة أي سجل مشاهدة أو بيانات شخصية.
* **انعدام التتبع والتحليلات:** خالية تماماً من أدوات Google Analytics أو Firebase أو برمجيات التتبع السلوكي.
* **انعدام الإعلانات:** أداة مجانية ونظيفة تماماً من أي إعلانات أو روابط ترويجية.


### ٦. دورة حياة البيانات والحذف:

* **انعدام الخوادم أو الحسابات:** تعمل الإضافة دون الحاجة لحسابات مستخدمين ودون خوادم خاصة بالمطور.
* **الحذف الكامل والفوري:** إزالة الإضافة من المتصفح توقف تنفيذها فوراً وتمسح كافة التفضيلات المخزنة محلياً.


### ٧. إدارة الأذونات وحقوق المستخدم:

يمكنك تعطيل أو حذف الإضافة في أي وقت عبر إعدادات المتصفح:
* **متصفحات كروم وإيدج وبريف وأوبرا:** اذهب إلى `chrome://extensions/` (أو `edge://extensions/`)، وابحث عن **SUB** واختر إزالة (Remove).
* **متصفح فايرفوكس:** اذهب إلى `about:addons` > **Extensions**، وابحث عن **SUB** واختر إزالة (Remove).


### ٨. التواصل والدعم:

لأي استفسارات أو بلاغات تخص الخصوصية وأمان الإضافة، يرجى التواصل عبر:  
**البريد الإلكتروني:** hamzabellouchcontact@gmail.com  
**GitHub:** [https://github.com/hamzabellouch/sub-ex](https://github.com/hamzabellouch/sub-ex)
