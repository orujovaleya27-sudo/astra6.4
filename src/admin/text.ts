import i18n, { languages, useText } from "../locales";
const labels = Object.fromEntries(
  `category Kateqoriya|Category|Категория
requests Müraciətlər|Requests|Обращения
email E-poçt|Email|Электронная почта
year İl|Year|Год
notesOnly Məcburi sahələr qorunur. Tələbə evi üçün sənədlər yalnız məlumat xarakterlidir. Tibbi sənəd tələb etməyin.|Required fields are protected. Housing document instructions are informational only. Never request medical records.|Обязательные поля защищены. Сведения о документах для общежития носят справочный характер. Не запрашивайте медицинские документы.
field_text Mesaj mətni|Message|Текст обращения
field_subject Fənn|Subject|Дисциплина
field_date Tarix|Date|Дата
field_topic Mövzu|Topic|Тема
field_residence Yaşayış yeri|Residence|Место жительства
field_phone Telefon|Phone|Телефон
field_reason Müraciətin səbəbi|Reason for applying|Причина обращения
field_previous Əvvəlki yaşayış məlumatı|Previous accommodation|Предыдущее проживание
topIssues AI tərəfindən müəyyən edilmiş əsas problemlər|Key issues identified by AI|Основные проблемы, выявленные ИИ
impact Toplu cavabların təsiri|Grouped response impact|Эффект групповых ответов
reduction Cavab əməliyyatlarının azalma faizi|Reduction in response operations|Сокращение числа операций ответа
lowPriority Aşağı|Low|Низкий
trendDirection Tendensiya|Trend|Динамика
increase Artım|Increase|Рост
decrease Azalma|Decrease|Снижение
stableTrend Sabit|Stable|Без изменений
newTopic Yeni mövzu|New topic|Новая тема
caseCount müraciət|requests|обращений
shareOf Seçilmiş müraciətlərdə payı|Share of selected requests|Доля выбранных обращений
moreIssues Digər təkrarlanan problemlər|Other recurring issues|Другие повторяющиеся проблемы
working İcrada olan|In progress|В работе
whyLate Bu mövzu üzrə gecikmiş müraciət var.|At least one request on this topic is overdue.|По этой теме есть просроченные обращения.
whyRepeat Eyni mövzu üzrə təkrar müraciətlər daxil olub.|Multiple requests concern the same topic.|Поступили повторные обращения по одной теме.
outcomeLog Nəticə|Outcome|Результат
typeOfRule Müvafiq qayda|Applicable rule|Применимое правило
allCases Bütün tarixçə|All history|Вся история
dateRangeError Tarix aralığını yoxlayın|Check the date range|Проверьте период

recentEsc Son eskalasiyalar|Recent escalations|Последние эскалации
adminRole İcraçı seçin|Select an assignee|Выберите исполнителя
unitType Şöbə növü|Department type|Тип отдела
assignedCount Təyin edilmiş|Assigned|Назначено
why Qayda şərtləri|Matched conditions|Условия правила
hourWindow Müddət siyasəti|Deadline policy|Политика сроков
suspended Hesab dayandırılıb|Suspended|Приостановлено
previousActive Əvvəlki aktiv|Previous open|Ранее открыто
previousLate Əvvəlki gecikmə|Previous overdue|Ранее просрочено
previousTime Əvvəlki orta (saat)|Previous mean (h)|Среднее ранее (ч)
reportDate Hazırlanma tarixi|Generated on|Дата подготовки
roleHint Yalnız səlahiyyətli şəxslər üçün|Authorised users only|Только для уполномоченных пользователей
az Azərbaycanca|Azerbaijani|Азербайджанский
en İngiliscə|English|Английский
ru Rusca|Russian|Русский
super Baş administrator|Super Admin|Главный администратор
lead Rəhbərlik|University leadership|Руководство
admin Universitet rəhbərliyi|University administration|Руководство университета
dashboard İdarəetmə paneli|Dashboard|Панель управления
subtitle Universitet üzrə tələbə müraciətlərinin ümumi vəziyyəti|Overview of student requests across the university|Обзор обращений студентов по университету
ai-insights AI analitikası|AI insights|ИИ-аналитика
aiSub Tələbə müraciətlərində təkrarlanan problemlərin və yaranan tendensiyaların təhlili|Recurring problems and emerging trends in student requests|Повторяющиеся проблемы и новые тенденции в обращениях
departments Fakültələr və şöbələr|Faculties and departments|Факультеты и отделы
staff Əməkdaşlar|Employees|Сотрудники
students Tələbələr|Students|Студенты
dormitory Tələbə evi|Dormitory|Общежитие
categories Kateqoriyalar|Categories|Категории
routing Yönləndirmə qaydaları|Routing rules|Правила маршрутизации
deadlines İcra müddətləri|Resolution deadlines|Сроки исполнения
escalations Eskalasiyalar|Escalations|Эскалации
analytics Performans analitikası|Performance analytics|Анализ эффективности
satisfaction Tələbə məmnuniyyəti|Student satisfaction|Удовлетворённость студентов
reports Hesabatlar|Reports|Отчёты
audit-logs Əməliyyat tarixçəsi|Audit log|Журнал операций
settings Tənzimləmələr|Settings|Настройки
general Ümumi|Overview|Обзор
management İdarəetmə|Management|Управление
process Proseslər|Processes|Процессы
demo Yalnız nümunə hesabı və ən azı 6 işarəli uydurma şifrə istifadə edin.|Use a sample email and a fictional password of at least six characters.|Используйте демонстрационный адрес и вымышленный пароль от 6 символов.
month Bu ay|This month|Этот месяц
semester Bu semestr|This semester|Этот семестр
custom Xüsusi tarix aralığı|Custom dates|Свой период
activeRows İcra gözləyən və icrada olan|Awaiting processing or in progress|Ожидают обработки или в работе
average Orta həll müddəti (saat)|Mean resolution (h)|Среднее время решения (ч)
rating Tələbə məmnuniyyəti|Student satisfaction|Оценка студентов
sample Rəy sayı|Ratings|Число оценок
responseRate Rəy faizi|Feedback response rate|Доля отзывов
totalRows Ümumi müraciətlər|Total requests|Всего обращений
previous Əvvəlki dövr|Previous period|Предыдущий период
cohort Müraciətlər daxilolma gününə görə qruplaşdırılıb. Statuslar cari vəziyyəti göstərir.|Grouped by submission date, with current outcomes.|По дате подачи с текущими результатами.
definitions İş yükünə cavablandırılmış müraciətlər daxil deyil. Gecikmə bütün açıq müraciətlər üzrə ayrıca hesablanır.|Workload excludes answered cases. Overdue is measured separately across all open cases.|Нагрузка исключает обращения с ответом. Просрочка учитывается отдельно по всем открытым обращениям.
issues AI tərəfindən müəyyən edilmiş problemlər|Issues identified by AI|Проблемы, выявленные ИИ
attention Diqqət tələb edən şöbələr|Departments requiring attention|Отделы, требующие внимания
rising Artım|Emerging|Рост
critical Yüksək|High|Высокий
normal Orta|Medium|Средний
share Pay|Share|Доля
priority Prioritet|Priority|Приоритет
advice Tövsiyə|Recommendation|Рекомендация
feeAdvice Aylıq ödənişi xidmətlər səhifəsində daha aydın göstərin.|Make the monthly fee more visible on the services page.|Выделите ежемесячную плату на странице услуг.
redistribute Müraciətlərin əməkdaşlar arasında bölgüsünə baxın.|Review distribution of work across staff.|Проверьте распределение обращений.
faqAdvice Bu mövzu üzrə tez verilən sualları yeniləyin.|Update the FAQ for this topic.|Обновите ответы на частые вопросы по теме.
state Vəziyyət|State|Состояние
newState Yeni|New|Новая
consider Nəzərdən keçirilir|Under review|На рассмотрении
acted Tədbir görülüb|Action taken|Меры приняты
archived Arxivləşdirilib|Archived|В архиве
grouped Toplu cavablandırılan müraciətlər|Grouped replies|Групповые ответы
operations Toplu əməliyyatlar|Bulk operations|Массовые операции
reached Fərqli tələbələr|Distinct students|Уникальные студенты
avoided Qənaət edilən fərdi əməliyyatlar|Individual actions avoided|Сэкономлено отдельных действий
load Aktiv iş / əməkdaş|Open cases per employee|Дел на сотрудника
lateRate Gecikmə faizi|Overdue rate|Доля просрочек
unack Qəbul edilməyib|Unacknowledged|Не принято
ackTime Orta qəbul müddəti (saat)|Mean acknowledgement (h)|Среднее до принятия (ч)
maxLate Ən uzun gecikmə (saat)|Longest current delay (h)|Максимальная задержка (ч)
communication Ünsiyyət|Communication|Общение
delay Gecikmə|Delay|Задержка
themes Rəylərin mövzuları|Feedback themes|Темы отзывов
name Ad və soyad|Full name|ФИО
first Ad|First name|Имя
surname Soyad|Last name|Фамилия
position Vəzifə|Position|Должность
role Rol|Role|Роль
manager Şöbə müdiri|Department manager|Начальник отдела
dept Şöbə|Department|Отдел
owner İcraçı|Assignee|Исполнитель
question Tələbə evi · məlumat|Dormitory · inquiry|Общежитие · вопрос
active Aktiv|Active|Активно
yes Bəli|Yes|Да
no Xeyr|No|Нет
off Dayandırılıb|Suspended|Приостановлено
add Əlavə et|Add|Добавить
edit Redaktə et|Edit|Изменить
reason Səbəb (şəxsi məlumat yazmayın)|Reason (no personal details)|Причина (без личных данных)
invalidAdmin Məlumatları, təkrarlanan ünvanı və uyğun şöbəni yoxlayın.|Check fields, duplicate email and destination eligibility.|Проверьте поля, адрес и допустимость отдела.
orphan Əvvəlcə aktiv işləri və qaydaları yenidən təyin edin.|Reassign active cases and rules first.|Сначала переназначьте дела и правила.
description Təsvir|Description|Описание
type Növ|Type|Тип
fields Tələb olunan sahələr|Required fields|Обязательные поля
group Toplu cavab|Group replies|Групповые ответы
keyword Açar söz|Keyword|Ключевое слово
title Ad|Name|Название
hours Ümumi müddət (saat)|Overall duration (hours)|Общий срок (ч)
warning Xəbərdarlıq həddi (saat)|Warning threshold (hours)|Порог предупреждения (ч)
capacity Ümumi yer|Total places|Всего мест
validity Rezerv üçün cavab müddəti (saat)|Reservation response window (hours)|Срок ответа на бронь (ч)
limit Aktiv iş / əməkdaş həddi|Open cases per employee threshold|Порог дел на сотрудника
university Universitetin adı|University name|Название университета
language Standart dil|Default language|Язык по умолчанию
notify Paneldə bildirişlər|Dashboard alerts|Уведомления панели
escalate Müddət keçdikdə eskalasiya (tətbiq açıq olduqda)|Escalate on expiry while app is running|Эскалация при просрочке, пока приложение открыто
simulate Yönləndirməni sına|Simulate routing|Проверить маршрут
fallback Standart qayda|Default rule|Базовое правило
manual Əl ilə yoxlayın|Manual review needed|Проверить вручную
demoLoad 240 nümunə əlavə et|Add 240 samples|Добавить 240 примеров
demoRemove Yalnız bu nümunələri sil|Remove only these samples|Удалить только эти примеры
future Yalnız yeni müraciətlərə tətbiq olunur. Forma və SİMA tələbləri mövcud prosesə bağlıdır.|Applies to future requests only. Forms and SIMA are fixed by workflow.|Только для новых обращений. Формы и SIMA определяются процессом.
actor İcra edən|Actor|Инициатор
page Əməliyyat|Operation|Операция
before Əvvəl|Before|До
after Sonra|After|После
time Tarix|Date|Дата
action Əməliyyat|Action|Действие
trend Müraciət dinamikası|Request trends|Динамика обращений
rules DEMO · Hədd, gecikmə, cavabsız mesaj, əməkdaş çatışmazlığı və ya 48 saatdan çox orta icra müddəti. Həcm təkbaşına keyfiyyət göstəricisi deyil.|DEMO · Threshold, overdue cases, unanswered messages, no staff or average resolution above 48 h. Volume alone does not measure quality.|ДЕМО · Порог, просрочка, сообщения без ответа, нехватка сотрудников или среднее время более 48 ч. Объём сам по себе не показатель качества.
waitDuration Orta gözləmə (gün)|Mean wait (days)|Среднее ожидание (дни)
searchAdmin Axtar|Search|Поиск
demoCount Əlavə nümunələr|Additional samples|Дополнительные примеры
timeZone Saat qurşağı|Time zone|Часовой пояс
dateRange Dövr|Period|Период
pending Rezerv|Reserved|Бронь
occupied Dolu|Occupied|Занято
available Boş|Available|Свободно
waiting Gözləyən|Waiting|Ожидают
total Ümumi|Total|Всего
topic Mövzu|Topic|Тема
id Kod|ID|Код
save Yadda saxla|Save|Сохранить
resetFilter Filtrləri sil|Clear filters|Очистить фильтры`
    .split("\n")
    .map((l) => [l.split(" ")[0], l.slice(l.indexOf(" ") + 1).split("|")]),
);
export function useLabels() {
  const t = useText();
  return (k: string) =>
    labels[k]?.[languages.indexOf(i18n.language)] ||
    t(k === "dean:applied-math" ? "mathOffice" : k);
}
