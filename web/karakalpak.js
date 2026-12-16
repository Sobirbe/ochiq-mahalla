// Local display names from Qaraqalpaqstan statistics, 2025 Q1, Xizmetler, p.15.
// https://www.qrstat.uz/files/425/Xabarnama-2025yanvar-mart/9465/Xizmetler.pdf
// Only map complete administrative labels. Keep mahalla names as supplied.
(()=>{
 const places={
  'Qoraqalpogʻiston Respublikasi':'Qaraqalpaqstan Respublikası',
  'Nukus shahri':'Nókis qalası','Nukus tumani':'Nókis rayonı',
  'Taxiatosh tumani':'Taqıyatas rayonı','Amudaryo tumani':'Ámiwdárya rayonı',
  'Beruniy tumani':'Beruniy rayonı','Boʻzatov tumani':'Bozataw rayonı',
  'Kegeyli tumani':'Kegeyli rayonı','Qoʻngʻirot tumani':'Qońırat rayonı',
  'Qanlikoʻl tumani':'Qanlıkól rayonı','Moʻynoq tumani':'Moynaq rayonı',
  'Taxtakoʻpir tumani':'Taxtakópir rayonı','Toʻrtkoʻl tumani':'Tórtkúl rayonı',
  'Xoʻjayli tumani':'Xojeli rayonı','Chimboy tumani':'Shımbay rayonı',
  'Shumanay tumani':'Shomanay rayonı','Yellikkala tumani':'Ellikqala rayonı',
  'Qoraoʻzak tumani':'Qaraózek rayonı'
 };
 const pattern=new RegExp('(?<![\\p{L}])(?:'+Object.keys(places).join('|')+')(?![\\p{L}])','gu');
 const display=s=>typeof s==='string'?(s==='O‘zbekiston'?'Ózbekstan':s.replace(pattern,k=>places[k])):s;
 const words={
 'Mahalla bo‘limlari':'Máhálle bólimleri','Tuman profili':'Rayon profili',
 'Joylashuvingiz faqat brauzeringizda ishlatiladi, serverga yuborilmaydi va saqlanmaydi.':'Jaylasqan jerińiz tek brauzerde qollanıladı, serverge jiberilmeydi hám saqlanbaydı.',
 'Xaritani bo‘yash':'Kartanı reńge boyaw','Qaysi darajada':'Qaysı dárejede','Ko‘rsatkich':'Kórsetkish',
 'Asosiy qatlamlar; rang bitta ko‘rsatkichni ifodalaydi':'Tiykarǵı qatlamlar. Reń bir kórsetkishti bildiredi.',
 'Rasmiy, taqsimlangan':'Rásmiy, bólistirilgen','Maktab 1 km piyoda masofada bo‘lgan bolalar (7–13 yosh)':'Mektepke shekem jayaw jolı 1 km den aspaytuǵın balalar (7–13 jas)',
 '3–5 yoshli bolalar':'3–5 jastaǵı balalar','O‘simlik qoplami ulushi':'Ósimlik penen qaplanǵan maydan úlesi','Sun’iy yo‘ldosh':'Jasalma joldas',
 'Issiq kunlar (≥35°C)':'Issı kúnler (≥35°C)','Ishsizlik (tuman)':'Jumıssızlıq (rayon)','Rasmiy':'Rásmiy',
 'Ogohlantirish signallari soni':'Eskertiw signalları sanı','Tajribaviy':'Tájiriybelik','Faqat asosiy qatlamlar':'Tek tiykarǵı qatlamlar',
 'Xaritadagi joylar':'Kartadaǵı orınlar','Maktab, bog‘cha yoki tibbiyot muassasalarini ko‘rsatish':'Mekteplerdi, balalar baqshaların yamasa medicina mákemelerin kórsetiw',
 'Ko‘rsatilmaydi':'Kórsetilmeydi','Bog‘chalar (OpenStreetMap)':'Balalar baqshaları (OpenStreetMap)','Barcha turlar':'Barlıq túrler',
 'Oilaviy tibbiyot va QVP':'Shańaraq medicinası hám QVP','Poliklinika yoki klinika':'Poliklinika yamasa klinika','Shifokor qabuli':'Shıpaker qabıllawı',
 'Shifoxona':'Emlewxana','Ixtisoslashtirilgan yordam':'Qánigelestirilgen járdem','ma’lumot yo‘q':'maǵlıwmat joq','mahalla':'máhálle','tuman':'rayon','hudud':'aymaq',
 'Qizil chegara — shu mahalla. Qo‘shni mahallani bosib, uning pasportini oching.':'Bul máhálleniń shegarası qızıl reń menen kórsetilgen. Qońsı máhálleniń pasportın ashıw ushın onı basıń.',
 'kishi · tumanning rasmiy aholisidan':'adam · rayonnıń rásmiy xalıq sanı tiykarında','Maydoni':'Maydanı','kishi / km²':'adam / km²',
 'Hozirgi ob-havo':'Házirgi hawa rayı','Prognoz, 2035 (ssenariy)':'Boljaw, 2035 (scenariy)','Havodagi PM2.5':'Hawadaǵı PM2.5',
 'Hozirgi prognoz mavjud emas':'Házirgi boljaw joq','Yillik o‘rtacha':'Jıllıq ortasha','Yillik o‘rtacha →':'Jıllıq ortasha →',
 'Aholi: Statistika agentligining tuman bo‘yicha rasmiy ma’lumoti, mahallalarga taqsimlangan; 2035 — BMT WPP 2024 asosida. ':'Xalıq sanı rayonnıń rásmiy statistikasınan máhállelerge bólistirilgen. 2035-jılǵı boljaw BMSH WPP 2024 tiykarında. ',
 'Maktabga piyoda':'Mektepke jayaw','7–13 yosh · 1 km ichida':'7–13 jas · 1 km sheńberinde','Eng yaqin birlamchi tibbiyot muassasasi':'Eń jaqın birlemshi medicina mákemesi',
 'Markazdan to‘g‘ri chiziqda · xarita to‘liq emas':'Oraydan tuwrı sızıq boyınsha · karta tolıq emes','Mos loyiha topilmadi':'Sáykes joybar tabılmadı',
 'Kimlarning piyoda yo‘lini qisqartirish mumkin?':'Kimlerdiń jayaw jolın qısqartıw múmkin?',
 'Uzoqda yashovchilarning qancha qismini qamrab olish mumkin deb hisoblaysiz?':'Uzaqta jasaytuǵınlardıń qansha bólegin qamtıwǵa boladı dep oylaysız?',
 'Maktabgacha 1 km dan uzoq yo‘l':'Mektepke shekem 1 km den uzaq jol','7–13 yoshli bolalar':'7–13 jastaǵı balalar',
 'Tibbiyot punktigacha 30 daqiqadan ortiq yo‘l':'Medicina punktine shekem 30 minuttan artıq jol','Yo‘l haqida ma’lumot yetarli emas.':'Jol haqqında maǵlıwmat jeterli emes.',
 'Yo‘li qisqarishi mumkin':'Jolı qısqarıwı múmkin','Loyihalarni ko‘rish':'Joybarlardı kóriw','Tumandagi mahallalar bilan solishtirish':'Rayondaǵı máhálleler menen salıstırıw',
 'Mahalla chegaralari ochiq manbalar asosida tuzilgan, ular rasmiy kadastr chegarasi emas. ':'Máhálle shegaraları ashıq derekler tiykarında dúzilgen. Olar rásmiy kadastr shegaraları emes. ',
 'Cheklovlar':'Sheklewler','Cheklovlar →':'Sheklewler →','Batafsil':'Tolıǵıraq',
 'Bu tadqiqot loyihasi. Mahalla raqamlari tumanlar bo‘yicha rasmiy ma’lumotlardan olingan baho bo‘lib, rasmiy mahalla statistikasi o‘rnini bosmaydi.':'Bul izertlew joybarı. Máhálle sanları rayonlar boyınsha rásmiy maǵlıwmatlardan alınǵan baha bolıp, rásmiy máhálle statistikasınıń ornın baspaydı.',
 'Bu tadqiqot loyihasi. Model va sun’iy yo‘ldosh asosidagi baholar mahallalar bo‘yicha rasmiy statistika o‘rnini bosmaydi.':'Bul izertlew joybarı. Model hám jasalma joldas tiykarındaǵı bahalar máhálleler boyınsha rásmiy statistikanıń ornın baspaydı.',
 'Masalan: Navbahor':'Mısalı: Órnek','o‘simlik qoplami aniqligi':'ósimlik qaplamınıń anıqlıǵı',
 'Ajratilgan budjet doirasida 7–13 yoshli nechta bolaning maktabga yo‘lini qisqartirish mumkin?':'Ajıratılǵan byudjet sheńberinde 7–13 jastaǵı neshe balanıń mektepke baratuǵın jolın qısqartıwǵa boladı?',
 'Dastlabki narxlar va qamrov foizlari misol uchun berilgan. Mahalliy smetaga qarab o‘zgartiring. Ikki reja muqobil, natijalarni qo‘shmang.':'Bahalar hám qamtıw procentleri mısal ushın berilgen. Olardı jergilikli smetaǵa qarap ózgertiń. Eki rejedegi nátiyjelerdi qospań.',
 'Uzoqdan qatnaydigan bolalar qamrovi':'Uzaqtan qatnaytuǵın balalardı qamtıw','Uzoqdan qatnaydiganlar':'Uzaqtan qatnaytuǵınlar',
 'Qatnov va ajratmalarni tekshirish':'Qatnaw hám ajıratılǵan qarjını tekseriw','Hisoblash usuli va cheklovlar':'Esaplaw usılı hám sheklewler',
 'Tibbiyot binolarini qurish yoki ta’mirlash':'Medicina imaratların qurıw yamasa ońlaw','Summasi ma’lum loyihalar':'Summası belgili joybarlar',
 'O‘rtadagi 50%':'Ortadaǵı 50%','Medianaga yaqin loyihalar':'Medianaǵa jaqın joybarlar','Ko‘rib chiqilgan loyihalar':'Kórip shıǵılǵan joybarlar',
 'Medianani yaxlitlab, bitta loyiha narxi sifatida sinab ko‘ring. Qamrov foizini alohida baholang.':'Mediananı dóńgeleklep, bir joybardıń bahası retinde sınap kóriń. Qamtıw procentin bólek bahalań.',
 'Kamida beshta summa kerak. Boshqa yilni yoki kengroq hududni tanlang.':'Keminde bes summa kerek. Basqa jıldı yamasa keńirek aymaqtı tańlań.',
 'Taqqoslashga qo‘shish':'Salıstırıwǵa qosıw','Tuman · hudud':'Rayon · aymaq','Hududlar bo‘yicha':'Aymaqlar boyınsha',
 'Aholi o‘sishi':'Xalıqtıń ósiwi','Xizmat':'Xızmet','Piyoda':'Jayaw','Saralash':'Saralaw','Maktab · 7–13 yosh':'Mektep · 7–13 jas',
 'Qatlamni tanlang':'Qatlamdı tańlań','Xarita qatlamlari':'Karta qatlamları','Yordam':'Járdem','Izoh':'Túsinik',
 'Qidirish':'Izlew','Taqqoslash uchun':'Salıstırıw ushın','Aholi va uy-joy':'Xalıq hám turǵın jay',
 'Ma’lumot yo‘q':'Maǵlıwmat joq','Ma’lumot yetarli emas':'Maǵlıwmat jeterli emes','Yetarli ma’lumot yo‘q':'Maǵlıwmat jeterli emes',
 'O‘zbekiston':'Ózbekstan','O‘zbekiston mahallalari atlasi':'Ózbekstan máhálleleri atlası',
 'O‘zbekiston mahallalari haqida ochiq ma’lumotlar':'Ózbekstan máhálleleri haqqında ashıq maǵlıwmatlar',
 'Asosiy bo‘limlar':'Tiykarǵı bólimler','Asosiy qismga o‘tish':'Tiykarǵı bólimge ótiw',
 'Mahalla':'Máhálle','Xarita':'Karta','Hududlar':'Aymaqlar','Mavzular':'Temalar','Ma’lumotlar':'Maǵlıwmatlar',
 'Investitsiya':'Investiciya','Menyu':'Menyu','Mahallamda nimalar bor?':'Máhállemde neler bar?',
 'Aholi, maktablar, bog‘chalar, tibbiy xizmatlar va mahallangizdagi g‘olib loyihalarga ajratilgan mablag‘larni ko‘ring.':'Xalıq sanı, mektepler, balalar baqshaları, medicinalıq xızmetler hám máhálleńizde jeńimpaz bolǵan joybarlarǵa ajıratılǵan qarjı haqqında maǵlıwmat alıń.',
 'Mahalla yoki tuman nomi':'Máhálle yamasa rayon atı','Masalan, Gultepa Qumqo‘rg‘on':'Mısalı, Órnek Nókis',
 'Aniqroq natija uchun tuman nomini ham yozing.':'Anıǵıraq nátiyje ushın rayon atın da jazıń.',
 'Mahallangiz nomini bilmasangiz. Joylashuv faqat brauzeringizda ishlatiladi.':'Máhálleńizdiń atın bilmeseńiz, bul túymeni basıń. Jaylasqan jerińiz tek brauzerde qollanıladı.',
 'Joylashuvim bo‘yicha topish':'Turǵan jerim boyınsha tabıw','Hudud bo‘yicha tanlash':'Aymaq boyınsha tańlaw',
 'Xaritani ochish':'Kartani ashıw','Sayt imkoniyatlari':'Sayt múmkinshilikleri','Topilmadi':'Tabılmadı','Yana ko‘rsatish':'Jáne kórsetiw',
 'Hudud':'Aymaq','Tuman yoki shahar':'Rayon yamasa qala','Hudud…':'Aymaq…','Tuman…':'Rayon…','Mahalla…':'Máhálle…',
 'Aholi zichligi, kishi/km², 2026 (taxminiy)':'Xalıq tıǵızlıǵı, adam/km², 2026 (shamalı)',
 'Maktab qancha uzoqda?':'Mektep qansha uzaqta?','Yaqinda klinika bormi?':'Jaqın jerde emlewxana bar ma?',
 'Yozda qayer issiqroq?':'Jazda qay jer ıssıraq?','Qayerga mablag‘ kerak?':'Qay jerge qarjı kerek?',
 'Tashabbusli budjet':'Baslamalı byudjet','Mahallaga bog‘langan loyihalar':'Máhállege baylanıstırılǵan joybarlar',
 'Mahallasi aniqlanmoqda':'Máhállesi anıqlanbaqta','Mahallalarga bog‘langan loyihalarning ma’lum ajratmalari':'Máhállelerge baylanıstırılǵan joybarlarǵa ajıratılǵan belgili qarjı',
 'Ajratma xarajat emas. Yuqoridan mahallangizni qidiring.':'Ajıratılǵan qarjı jumsalǵan qarjını bildirmeydi. Joqarıdan máhálleńizdi izleń.',
 'Investitsiya ustuvorliklarini solishtirish':'Investiciya basımlıqların salıstırıw','Barcha vositalar':'Barlıq qurallar','Havo sifati':'Hawa sapası',
 'tuman va shahar':'rayon hám qala','Qamrov':'Qamtıw','trln so‘m':'trln sum','so‘m':'sum','mln so‘m':'mln sum',
 'Mahalla pasportlari':'Máhálle pasportları','Mahallani qidirish':'Máhálleni izlew','Mahalla qidirish':'Máhálleni izlew',
 'Istalgan mahallani nomi yoki tumani bo‘yicha qidiring':'Máhálleni atı yamasa rayonı boyınsha izleń',
 'Tumanni tanlang…':'Rayondı tańlań…','Mahallani tanlang…':'Máhálleni tańlań…','Boshqa mahallani tanlang':'Basqa máhálleni tańlań',
 'Joyni topish':'Orındı tabıw','Joylashuv':'Jaylasqan jeri','Qidiruv':'Izlew','Xaritada':'Kartada','Xaritada ko‘rish':'Kartada kóriw',
 'Qatlamlar':'Qatlamlar','Yil':'Jıl','Qiymat':'Mánisi','Aholi soni':'Xalıq sanı','Aholi soni, 1-yanvar':'Xalıq sanı, 1-yanvar',
 'Aholi':'Xalıq','Aholi zichligi':'Xalıq tıǵızlıǵı','Tuman':'Rayon','Mahallalar':'Máhálleler','Barchasi':'Barlıǵı','Barcha hududlar':'Barlıq aymaqlar',
 'Ulashish':'Bólisiw','Havola nusxalandi':'Silteme kóshirildi','Yopish':'Jabıw','Oldingi':'Aldınǵı','Keyingi':'Keyingi','Yuklanmoqda…':'Júklenbekte…',
 'Maktablar':'Mektepler','Bog‘chalar':'Balalar baqshaları','Maktab':'Mektep','Bog‘cha':'Balalar baqshası','Tibbiyot':'Medicina',
 'Tibbiy xizmatlar':'Medicinalıq xızmetler','Tibbiyot muassasalari xaritada':'Kartadaǵı medicina mákemeleri','Tibbiyot: xarita va rasmiy son':'Medicina: karta hám rásmiy san',
 'Yashash muhiti':'Jasaw ortalıǵı','Erta ogohlantirish':'Erte eskertiw','Mahallalarni taqqoslash':'Máhállelerdi salıstırıw','Taqqoslash':'Salıstırıw',
 'Tuman investitsiya xaritasi':'Rayonnıń investiciya kartası','Maktabga qatnov uchun budjet':'Mektepke qatnaw ushın byudjet','Investitsiya ustuvorliklari':'Investiciya basımlıqları',
 'Yangi obyekt joyi':'Jańa obyekttiń ornı','Loyihamni xaritaga tushirish':'Joybarımdı kartaǵa túsiriw','Dala tekshiruvi uchun mahallalarni saralash':'Ornında tekseriw ushın máhállelerdi tańlaw',
 'Ma’lumotlar sifati':'Maǵlıwmatlar sapası','Bu saytda nimalarni ko‘rish mumkin?':'Bul saytta nelerdi kóriwge boladı?',
 'Qo‘llanma: saytdan qanday foydalanish':'Qollanba: sayttan qalay paydalanıw kerek','Yuklab olish':'Júklep alıw','Yangiliklar':'Jańalıqlar',
 'Loyiha haqida va iqtibos':'Joybar haqqında hám silteme','Manbalar':'Derekler','Metodologiya':'Metodologiya','Ma’lumotlar versiyasi':'Maǵlıwmatlar versiyası',
 'Budjet':'Byudjet','Ustuvor ehtiyojlar':'Baslı mútájlikler','Mahallamning ustuvor ehtiyojlari':'Máhállemniń baslı mútájlikleri',
 'Investitsiya hisoboti':'Investiciya esabatı','Fayllar, QR-kod va ma’lumotlar sifati':'Fayllar, QR-kod hám maǵlıwmatlar sapası',
 'Batafsil ko‘rsatkichlar':'Tolıq kórsetkishler','Xato haqida xabar berish':'Qáte haqqında xabar beriw','maydon':'maydan',
 'Ob-havo':'Hawa rayı','Hozir':'Házir','kishi':'adam','kun':'kún','Mahalla pasporti':'Máhálle pasportı',
 'Maktabga qatnovni yaxshilash':'Mektepke qatnawdı jaqsılaw','Jami budjet':'Jámi byudjet','Maktabgacha piyoda masofa':'Mektepke shekemgi jayaw aralıq',
 'Reja':'Reje','Bitta loyiha narxi':'Bir joybardıń bahası','Tanlash usuli':'Tańlaw usılı','Ko‘proq bolani qamrab olish':'Kóbirek balanı qamtıw',
 'Tumanlarga navbat bilan':'Rayonlar boyınsha gezegi menen','Loyihalar':'Joybarlar','Tuman va shaharlar':'Rayonlar hám qalalar','Qoldiq':'Qaldıq',
 'Rejadagi xarajat':'Rejelestirilgen qárejet','Bir bolaga':'Bir balaǵa','bola':'bala','Baholangan mahallalar':'Bahalangan máhálleler',
 'Loyiha turi':'Joybar túri','Maktabni ta’mirlash':'Mektepti ońlaw','Maktabni kengaytirish':'Mektepti keńeytiw','Ichimlik suvi':'Ishimlik suw',
 'Piyodalar yo‘li':'Jayaw adamlar jolı','Ko‘kalamzorlashtirish':'Kógallandırıw','Ko‘chalarni yoritish':'Kóshelerdi jaqtılandırıw',
 'Ajratmalar medianasi':'Ajıratılǵan qarjı medianası','Taqqoslash hududi':'Salıstırıw aymaǵı','Open Budget loyihalariga qancha mablag‘ ajratilgan?':'Open Budget joybarlarına qansha qarjı ajıratılǵan?'
 };
 function translate(s){
  if(typeof s!=='string')return s;
  if(Object.hasOwn(words,s))return words[s];
  return display(s).replace(/^Mahallaning taxminiy aholisi, /,'Máhálleniń shamalı xalıq sanı, ')
   .replace(/^tumandagi (\d+) ta mahalla orasida (\d+)-o‘rin$/,'rayondaǵı $1 máhálle arasında $2-orın')
   .replace(/^kishi, shu ssenariy bo‘yicha/,'adam, usı scenariy boyınsha')
   .replace(/^Barcha qatlamlar /,'Barlıq qatlamlar ')
   .replace(/^(\d+)-yildan o‘zgarish$/,'$1-jıldan bergi ózgeris')
   .replace(/^Xaritadagi (.+) ta mahalla (\d+)-yilgi birlashtirishdan oldingi chegaralarda; rasmiy son (\d+)-yilda (.+) ta \(SIAT\)\.$/,'Kartada $1 máhálle $2-jılǵı birlestiriwden aldınǵı shegaralarda kórsetilgen. $3-jılǵı rásmiy san $4 (SIAT).')
 }
 window.KAA={display,translate};
})();
