import {aiText} from "./ai";
import {live,remote} from "../shared/remote";
import { staffText } from "../staff/words";
import { conditions } from "./conditions";
import { residenceText } from "./residence";
import { appeals } from "./appeals";
import { academicLabels } from "../services/academics";
import { universityLabels } from "../services/university";
import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
const strings = {
  ...aiText,
  "dean:physics":"Fizika fakültəsinin dekanlığı|Physics dean’s office|Деканат физического факультета",
  "dean:history":"Tarix fakültəsinin dekanlığı|History dean’s office|Деканат исторического факультета",
  "dean:law":"Hüquq fakültəsinin dekanlığı|Law dean’s office|Деканат юридического факультета",
  liveAdmin:"İdarəetmə|Administration|Администрация",
  liveStaff:"Əməkdaş|Staff|Сотрудники",
  forgot:"Şifrəni unutmusunuz?|Forgot password?|Забыли пароль?",
  liveReset:"Yeni şifrə|New password|Новый пароль",
  verifyEmail:"E-poçtunuzu yoxlayın.|Check your email.|Проверьте почту.",
  verified_account_required:"Bu e-poçtla təsdiqlənmiş aktiv hesab tapılmadı. Əvvəlcə qeydiyyatdan keçib e-poçtu təsdiqləyin.|No active verified account found. Register and verify this email first.|Активная подтверждённая учётная запись не найдена. Сначала зарегистрируйтесь и подтвердите почту.",
  staff_account_reserved:"Bu hesab artıq tələbə və ya idarəçi hesabıdır, yaxud deaktiv edilib. Ayrı təsdiqlənmiş hesab seçin.|This account is enrolled, privileged or suspended. Use a separate verified account.|Этот аккаунт уже используется студентом или руководством либо отключён. Выберите отдельный подтверждённый аккаунт.",
  staff_link_conflict:"Hesab artıq başqa əməkdaşa bağlıdır və ya e-poçt mövcud hesaba uyğun deyil.|Account already linked or email does not match the linked account.|Аккаунт уже связан с сотрудником или адрес не соответствует привязанному аккаунту.",
  staff_save_failed:"Əməkdaş məlumatlarının saxlanması təsdiqlənmədi. Siyahını yeniləyin.|Could not verify the saved employee. Refresh the list.|Не удалось подтвердить сохранение сотрудника. Обновите список.",
  staffLinkHint:"Əvvəlcə /login səhifəsində ayrıca hesab yaradın və e-poçtu təsdiqləyin. Tələbə profilini doldurmayın.|First register a separate account at /login and verify the email. Leave the student profile blank.|Сначала зарегистрируйте отдельную учётную запись на /login и подтвердите почту. Не заполняйте профиль студента.",

  ...staffText,
  ...residenceText,
  ...conditions,
  ...universityLabels,
  ...appeals,
  ...academicLabels,
  zoom: "Böyüt|Zoom in|Увеличить",
  fit: "Səhifəyə sığdır|Fit page|По размеру страницы",
  housingReason:
    "Yataqxanaya ehtiyacın səbəbi (azərbaycanca, tam cümlə)|Reason for housing (a full sentence in Azerbaijani)|Причина заселения (предложение на азербайджанском)",
  firstName: "Ad|First name|Имя",
  lastName: "Soyad|Last name|Фамилия",
  patronymic:
    "Ata adı (istəyə bağlı)|Patronymic (optional)|Отчество (необязательно)",
  studentId: "Tələbə nömrəsi|Student ID|Номер студента",
  faculty: "Fakültə|Faculty|Факультет",
  specialization: "İxtisas|Specialization|Специальность",
  academicYear: "Kurs|Year of study|Курс",
  groupNumber: "Qrup nömrəsi|Group number|Номер группы",
  educationLevel: "Təhsil səviyyəsi|Education level|Уровень образования",
  universityEmail: "E-poçt ünvanı|Email address|Адрес электронной почты",
  save: "Yadda saxla|Save|Сохранить",
  saved: "Profil yeniləndi.|Profile updated.|Профиль обновлён.",
  profileSaveFailed:
    "Profilin saxlanması təsdiqlənmədi. Tələbə nömrəsini və bağlantını yoxlayıb yenidən cəhd edin.|Could not confirm that your profile was saved. Check your student ID and connection, then retry.|Не удалось подтвердить сохранение профиля. Проверьте номер студента и подключение, затем повторите попытку.",
  profileError:
    "Məlumatları və e-poçtu yoxlayın.|Check your details and email.|Проверьте данные и адрес почты.",
  dean: "Fakültə dekanlığı|Faculty dean’s office|Деканат факультета",
  pdf: "PDF yüklə|Download PDF|Скачать PDF",
  print: "Çap et|Print|Печать",
  pdfError:
    "PDF hazırlana bilmədi. Yenidən cəhd edin.|PDF generation failed. Try again.|Не удалось создать PDF. Попробуйте ещё раз.",
  verify:
    "Müraciətdə göstərilən məlumatların düzgünlüyünü təsdiq edirəm.|I confirm that the information in this request is accurate.|Подтверждаю достоверность данных в заявке.",
  step0: "Müraciətin yazılması|Write request|Создание заявки",
  step1: "Məlumatların yoxlanılması|Check details|Проверка данных",
  step2: "Ərizəyə ön baxış|Preview application|Просмотр заявления",
  step3: "Təsdiqləmə|Confirmation|Подтверждение",
  lastUpdate: "Son yenilənmə|Last updated|Обновлено",
  deadline:
    "Müraciətin son tamamlanma müddəti|Final completion deadline|Крайний срок завершения заявки",
  deadlineNote:
    "Müraciətinizin bu tarixədək yekunlaşdırılması nəzərdə tutulur.|Your request is scheduled for completion by this date.|Заявку планируется завершить к этой дате.",
  overdue:
    "İcra müddəti keçib|Completion deadline passed|Срок исполнения истёк",
  pending: "Hələ cavab yoxdur.|No response yet.|Ответа пока нет.",
  topic:
    "Sorğunun mövzusu (azərbaycanca)|Inquiry topic (in Azerbaijani)|Тема запроса (на азербайджанском)",
  format: "gg.aa.iiii|dd.mm.yyyy|дд.мм.гггг",
  demoName:
    "Nümunə profil · Göndərmək üçün daxil olun.|Sample profile · Sign in to submit.|Пример профиля · Войдите для отправки.",
  profileHint:
    "Ərizə üçün məlumatları azərbaycanca yazın.|Enter details in Azerbaijani for the application.|Заполните данные на азербайджанском языке.",
  confirmed: "Təsdiq vaxtı|Confirmed at|Время подтверждения",
  legacy:
    "Bu köhnə müraciətin sənədi saxlanmayıb.|No document was stored for this earlier request.|Для старой заявки документ не сохранён.",

  home: "Ana səhifə|Home|Главная",
  new: "Yeni müraciət|New request|Новая заявка",
  mine: "Müraciətlərim|My requests|Мои заявки",
  services: "Universitet xidmətləri|University services|Услуги университета",
  help: "Kömək|Help|Помощь",
  login: "Giriş|Sign in|Войти",
  register: "Qeydiyyat|Register|Регистрация",
  logout: "Çıxış|Sign out|Выйти",
  profile: "Tələbə profili|Student profile|Профиль студента",
  student: "Aylin Məmmədova|Aylin Mammadova|Айлин Мамедова",
  demo: "Demo hesabla daxil ol|Use demo account|Войти в демо-аккаунт",
  auth: "Demo giriş. Yalnız uydurma məlumat daxil edin. Bütün girişlər eyni yerli profili açır. Parol saxlanmır.|Demo sign-in. Use fictional details only. All sign-ins open the same local profile. Passwords are never saved.|Демовход. Используйте вымышленные данные. Все входы открывают один локальный профиль. Пароль не сохраняется.",
  email: "E-poçt|Email|Электронная почта",
  name: "Ad və soyad|Full name|Имя и фамилия",
  pass: "Parol (ən azı 6 simvol)|Password (6+ characters)|Пароль (от 6 символов)",
  invalid:
    "Adı, e-poçtu və parolu yoxlayın.|Check the name, email and password.|Проверьте имя, почту и пароль.",
  heading:
    "Sizə necə kömək edə bilərik?|How can we help you?|Чем мы можем вам помочь?",
  intro:
    "Müraciətinizi yazın, UniFlow onu uyğun şöbəyə yönləndirməyə və nəticəni izləməyə kömək etsin.|Describe your request. UniFlow helps you send it to the right department and track its progress.|Опишите свой вопрос. UniFlow поможет направить заявку в нужный отдел и отследить результат.",
  placeholder:
    "Müraciətinizi öz sözlərinizlə yazın...|Describe your request in your own words...|Опишите свой вопрос своими словами...",
  attach: "Fayl əlavə et|Attach file|Прикрепить",
  send: "Göndər|Send|Отправить",
  analyze: "Təhlil edilir…|Analyzing…|Анализ…",
  short:
    "Ən azı 10 simvol yazın.|Enter at least 10 characters.|Введите не менее 10 символов.",
  fileError:
    "PDF, JPG və ya PNG seçin (maks. 2 MB).|Choose a PDF, JPG or PNG (max 2 MB).|Выберите PDF, JPG или PNG (до 2 МБ).",
  remove: "Sil|Remove|Удалить",
  q0: "Apellyasiya müraciəti|Exam appeal|Апелляция",
  q1: "Mübadilə proqramları|Exchange programs|Программы обмена",
  q2: "Tələbə evi (yataqxana)|Housing request|Заявка на общежитие",
  c0: "Apellyasiya|Appeals|Апелляция",
  c1: "Beynəlxalq əlaqələr|International relations|Международные связи",
  c2: "Tələbə evi|Student housing|Общежитие",
  c3: "Akademik arayış|Academic certificate|Академическая справка",
  c4: "Təhsil haqqı|Tuition fees|Оплата обучения",
  c5: "Təqaüd|Scholarships|Стипендия",
  c6: "Ümumi müraciət|General inquiry|Общий вопрос",
  d0: "İmtahan nəticəsinə yenidən baxılması|Request a review of an exam result|Пересмотр результата экзамена",
  d1: "Mübadilə proqramları və xaricdə təhsil|Exchange programs and study abroad|Обмен и обучение за рубежом",
  d2: "Yataqxanada yerləşmə üçün müraciət edin və müraciətinizin vəziyyətini izləyin.|Apply for student housing and track your application.|Подайте заявку на заселение и отслеживайте её статус.",
  d3: "Tələbə statusu və təhsil arayışları|Enrollment and study certificates|Справки о статусе и обучении",
  d4: "Ödənişlər və təhsil haqqı ilə bağlı suallar|Tuition and payment questions|Вопросы об оплате обучения",
  d5: "Təqaüd şərtləri və ödənişləri|Eligibility and scholarship payments|Условия и выплаты стипендий",
  ex0: "Riyazi analizdən apellyasiya vermək istəyirəm.|I want to appeal my exam for Mathematical Analysis.|Хочу подать апелляцию по предмету Математический анализ.",
  ex1: "İsraildə keçirilən mübadilə proqramının müraciət şərtləri haqqında məlumat almaq istəyirəm.|What are the application conditions for the exchange program in Israel?|Каковы условия подачи заявки на программу обмена в Израиле?",
  ex2: "Rayondan gəlmişəm və universitetin yataqxanasında yerləşmək istəyirəm.|I come from out of town and would like to live in a university dormitory.|Я из другого города и хочу поселиться в университетском общежитии.",
  ex3: "Akademik arayış haqqında məlumat almaq istəyirəm.|How can I request an academic certificate?|Как получить академическую справку?",
  ex4: "Təhsil haqqı üçün hansı ödəniş üsulları var?|What payment methods are available for tuition fees?|Как можно оплатить обучение?",
  ex5: "Təqaüd şərtləri haqqında məlumat almaq istəyirəm.|What are the scholarship eligibility criteria?|Каковы условия получения стипендии?",

  simulation:
    "Süni intellekt simulyasiyası · Şöbələr və tələblər yalnız demo nümunələridir.|Simulated AI · Departments and requirements are demo examples only.|Имитация ИИ · Отделы и требования приведены для примера.",
  category:
    "Müəyyən edilmiş kateqoriya|Detected category|Определённая категория",
  dept: "Şöbə|Department|Отдел",
  proposed: "Təklif olunan şöbə|Suggested department|Предлагаемый отдел",
  info: "Müraciət məlumatları|Request information|Данные заявки",
  subject: "Fənn|Subject|Предмет",
  score: "İmtahan balı|Exam score|Балл за экзамен",
  reason: "Səbəb|Reason|Причина",
  date: "İmtahan tarixi|Exam date|Дата экзамена",
  region:
    "Yaşadığınız şəhər və ya rayon|Home city or district|Город или район проживания",
  term: "Yaşayış müddəti|Requested stay|Срок проживания",
  docs: "Sənəd siyahısı (demo) · Tələbə kartı, yaşayış yeri haqqında arayış. Real sənəd yükləməyin.|Sample checklist · Student card, proof of residence. Do not upload real documents.|Пример списка · Студенческий билет, справка о проживании. Не загружайте реальные документы.",
  missing:
    "Çatışmayan məlumatları tamamlayın.|Complete the missing details.|Заполните недостающие данные.",
  valid:
    "Bütün sahələri doldurun. İmtahan tarixi bu gündən gec ola bilməz.|Complete all fields. Exam dates cannot be in the future.|Заполните все поля. Дата экзамена не может быть в будущем.",
  preview: "Ərizəyə ön baxış|Application preview|Просмотр заявления",
  formal:
    "İmtahan nəticəmə yenidən baxmağınızı xahiş edirəm.|I respectfully request a review of my exam result.|Прошу пересмотреть результат моего экзамена.",
  confirm: "Təsdiqlə və göndər|Confirm and submit|Подтвердить и отправить",
  edit: "Düzəliş et|Edit|Изменить",
  back: "Geri|Back|Назад",
  original: "Müraciət mətni|Original request|Текст заявки",
  status: "Status|Status|Статус",
  s0: "Qəbul edildi|Received|Принята",
  s1: "Yönləndirildi|Routed|Направлена",
  s2: "Araşdırılır|Under review|На рассмотрении",
  s3: "Əlavə məlumat tələb olunur|More information needed|Нужны уточнения",
  s4: "Cavablandırıldı|Answered|Дан ответ",
  s5: "Tamamlandı|Completed|Завершена",
  search: "Müraciət axtar|Search requests|Поиск заявок",
  all: "Hamısı|All|Все",
  empty: "Müraciət tapılmadı.|No requests found.|Заявки не найдены.",
  details: "Ətraflı|View details|Подробнее",
  sent: "Göndərilmə tarixi|Submitted|Дата подачи",
  timeline: "Müraciətin tarixçəsi|Request history|История заявки",
  reply: "Rəsmi cavab (demo)|Official response (demo)|Официальный ответ (демо)",
  answer:
    "Sorğunuza baxıldı. Ətraflı məlumat üçün tələbə xidmətləri ilə əlaqə saxlaya bilərsiniz.|We reviewed your inquiry. Contact student services for more details.|Мы рассмотрели ваш запрос. За подробностями обратитесь в студенческую службу.",
  extra:
    "Zəhmət olmasa, yaşayış müddətini dəqiqləşdirin və ya nümunə sənəd əlavə edin.|Please specify your stay dates or attach a sample document.|Уточните срок проживания или приложите пример документа.",
  added: "Əlavə məlumat|Additional information|Дополнительные сведения",
  notifications: "Bildirişlər|Notifications|Уведомления",
  read: "Hamısını oxunmuş kimi qeyd et|Mark all as read|Отметить все как прочитанные",
  n0: "Müraciətiniz qəbul edildi.|Your request was received.|Заявка принята.",
  n1: "Müraciətiniz aidiyyəti şöbəyə yönləndirildi.|Your request was routed to the relevant office.|Заявка направлена в нужный отдел.",
  n2: "Müraciətiniz araşdırılır.|Your request is under review.|Заявка на рассмотрении.",
  n3: "Əlavə sənəd tələb olunur.|An additional document is requested.|Нужен дополнительный документ.",
  n4: "Müraciətiniz cavablandırıldı.|Your request was answered.|На заявку дан ответ.",
  n5: "Müraciətiniz tamamlandı.|Your request is complete.|Заявка завершена.",
  f0: "Müraciət necə yaradılır?|How do I create a request?|Как создать заявку?",
  a0: "Ana səhifədə sualınızı yazın, Göndər düyməsini seçin və ön baxışdan sonra təsdiqləyin.|Describe your question on the home page, select Send, then review and confirm.|Введите вопрос на главной странице, нажмите «Отправить», проверьте и подтвердите.",
  f1: "Müraciətin statusunu necə izləyə bilərəm?|How do I track my request?|Как отследить статус?",
  a1: "Müraciətlərim bölməsində Ətraflı düyməsi ilə tarixçəni açın.|Open My requests and select View details to see the history.|В разделе «Мои заявки» нажмите «Подробнее», чтобы увидеть историю.",
  f2: "Əlavə sənəd necə təqdim olunur?|How do I add a document?|Как добавить документ?",
  a2: "Əlavə məlumat tələb olunarsa, müraciəti açın və nümunə fayl əlavə edin.|When more information is requested, open the request and attach a sample file.|Если нужны уточнения, откройте заявку и приложите пример файла.",
  f3: "Cavab gecikdikdə nə etməliyəm?|What if a reply is delayed?|Что делать, если ответа нет?",
  a3: "Bu demo real cavab almır. Real müraciət üçün universitetlə birbaşa əlaqə saxlayın.|This demo receives no live replies. Contact the university directly for real inquiries.|Демо не получает реальные ответы. По реальным вопросам обратитесь в университет.",
  f4: "Müraciətimi necə düzəldə bilərəm?|How do I edit a request?|Как исправить заявку?",
  a4: "Təsdiqdən əvvəl Düzəliş et düyməsini seçin. Sonra yeni müraciət yarada bilərsiniz.|Choose Edit before confirming. After submission you can create a new request.|До подтверждения нажмите «Изменить». После отправки можно создать новую заявку.",
  notice: live ? "Hackathon prototipi · Məlumatlar Supabase-də saxlanılır.|Hackathon prototype · Data is stored in Supabase.|Прототип хакатона · Данные хранятся в Supabase." :
    "Hackathon prototipi · Məlumatlar yalnız bu brauzerdə saxlanır.|Hackathon prototype · Data stays in this browser.|Прототип хакатона · Данные хранятся только в этом браузере.",
  storage:
    "Yaddaş doludur. Daha kiçik fayl seçin.|Storage full. Choose a smaller file.|Хранилище заполнено. Выберите файл поменьше.",
  menu: "Menyu|Menu|Меню",
  lang: "Dil|Language|Язык",
};
export const languages = ["az", "en", "ru"];
const resources = Object.fromEntries(
  languages.map((l, i) => [
    l,
    {
      translation: Object.fromEntries(
        Object.entries(strings).map(([k, v]) => [k, v.split("|")[i]]),
      ),
    },
  ]),
);
i18n.use(initReactI18next).init({
  resources,
  lng:
    localStorage.language ||
    (live?remote.config:JSON.parse(localStorage.ufPolicy || "null"))?.settings.language ||
    "az",
  fallbackLng: "az",
  interpolation: { escapeValue: false },
});
export function useText() {
  const { t } = useTranslation();
  return (k: string) => {
    if(live&&k==="localOnly")return String(t("notice"));
    const c = (live?remote.config:JSON.parse(localStorage.ufPolicy || "null"));
    return (
      (c?.departments[k] ||
        (/^c[0-6]$/.test(k) ? c?.categories[k.slice(1)] : null))?.[
        i18n.language
      ] || String(t(k))
    );
  };
}
export default i18n;
