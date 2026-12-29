# የኢንዱስትሪ ማውጫ፦ የመጫኛ መመሪያ

ስሪት 1.0.0 · Next.js 16.5 + React 19.3 + Tailwind CSS 4.3 · NestJS 12.7 · MySQL/MariaDB ከ Prisma ORM 7.10 ጋር · Redis (አማራጭ)

ይህ zip ለመጫን የተዘጋጀ ሙሉ መተግበሪያ ይዟል። አንድ የ Node.js ፕሮግራም የድረ-ገጹን ገጾችና የREST API ን አብሮ ያቀርባል። በሰርቨሩ ላይ ምንም ነገር መገንባት (build ማድረግ) አያስፈልግም።

## የሚያስፈልጉ ነገሮች

| | ዝቅተኛው | እዚህ የተፈተነው |
|---|---|---|
| የ Linux ሰርቨር (x64) | glibc 2.28 ወይም ከዚያ በላይ (AlmaLinux/Rocky 8+፣ Ubuntu 20.04+፣ Debian 11+) | Ubuntu 24.04 |
| Node.js | 22.12 ወይም ከዚያ በላይ (24 ወይም 26 LTS ይመረጣል) | 22.24፣ 26.15 |
| የመረጃ ቋት | MySQL 8.0+ ወይም MariaDB 10.6+፣ utf8mb4 | MariaDB 10.11 እና 11.8፣ MySQL 8.4 |
| Redis | አማራጭ ነው፤ ከሌለ የመግቢያ ክፍለ-ጊዜዎች በመረጃ ቋቱ ውስጥ ይቀመጣሉ | Redis 7.0 እና 8.12 |

የ Windows Plesk ሰርቨሮች በዚህ መመሪያ ውስጥ አልተካተቱም (አብሮ የተካተተው የይለፍ ቃል ቤተ-መጻሕፍት ለ Linux የተገነባ ነው)።

## የትኛውን መንገድ መምረጥ

| መንገድ | የሚያስፈልገው | ተስማሚ የሚሆነው |
|---|---|---|
| **ሀ. የ Plesk Node.js extension** | በsubscription ላይ የ Node.js extension፤ SSH ወይም root አያስፈልግም | የ Node.js ድጋፍ ያለው መደበኛ የ Plesk ሆስቲንግ |
| **ለ. የሲስተም አገልግሎት + የ Plesk proxy** | በሰርቨሩ ላይ የ root SSH | Plesk ያለበት የራስዎ VPS፤ Redis ም ሲፈልጉ |
| **ሐ. Docker** | የ Plesk Docker extension ወይም Docker ያለው ማንኛውም ሰርቨር፤ root SSH ይመረጣል | መተግበሪያው፣ የመረጃ ቋቱና Redis በአንድ ላይ እንዲሆኑ ሲፈልጉ |

Node.js የማይደግፍ የጋራ ሆስቲንግ (shared hosting) ይህን መተግበሪያ ማስኬድ አይችልም።

## ከመጀመርዎ በፊት (ለሁሉም መንገዶች)

1. **የመረጃ ቋት።** በ Plesk፦ *Websites & Domains > Databases > Add Database*። የመረጃ ቋቱን ስም፣ ተጠቃሚውን፣ የይለፍ ቃሉንና አድራሻውን (host፣ ብዙ ጊዜ `localhost`) ይመዝግቡ። መንገድ ሐ የራሱን የመረጃ ቋት ይዞ ይመጣል።
2. **የመረጃ ቋቱ አድራሻ።** በአንድ መስመር እንዲህ ይጻፋል፦ `mysql://USER:PASSWORD@127.0.0.1:3306/DATABASE`። የይለፍ ቃሉ `@ # / : ? %` ካለበት በምትካቸው `%40 %23 %2F %3A %3F %25` ይጻፉ፤ ወይም ፊደልና ቁጥር ብቻ ያለው የይለፍ ቃል ይምረጡ።
3. **የመረጃ ማስቀመጫ ፎልደር።** የተጫኑ ሎጎዎችና የመጀመሪያው የማዋቀሪያ ቁልፍ የሚቀመጡት በ `DATA_DIR` ውስጥ ነው (ነባሪው በመተግበሪያው ፎልደር ውስጥ ያለው `data/` ነው)። ይህን ፎልደር ከመረጃ ቋቱ ጋር አብረው መጠባበቂያ (backup) ያድርጉ።

---

## መንገድ ሀ፦ የ Plesk Node.js extension (root አያስፈልግም)

በእውነተኛ የ Plesk ሰርቨር ላይ ገና አልተሞከረም። ደረጃዎቹ የ Plesk ን የራሱን ሰነዶች ይከተላሉ፤ እነዚሁ ፋይሎች በቀጥታ በ Node.js ተፈትነዋል።

1. *Files*፦ `industry-directory-node-1.0.0.zip` ን በዶሜይኑ መነሻ ፎልደር ውስጥ (ከ `httpdocs` ጎን እንጂ በውስጡ አይደለም) ይጫኑና *Extract* ይምረጡ። `industry-directory-node` የሚባል ፎልደር ይፈጠራል።
2. *Websites & Domains > (ዶሜይኑ) > Node.js > Enable Node.js*፤ ከዚያ እነዚህን ያስተካክሉ፦
   - **Node.js version**፦ 22 ወይም ከዚያ በላይ
   - **Application root**፦ `/industry-directory-node`
   - **Document root**፦ `/industry-directory-node/public` (ባዶ ፎልደር ነው፤ ሁሉም ጥያቄ ወደ መተግበሪያው እንዲሄድ ያደርጋል)
   - **Application mode**፦ production
   - **Application startup file**፦ `app.cjs` (የ Plesk Passenger መተግበሪያዎችን የሚያስጀምረው በ `require()` ስለሆነ፣ ይህ ትንሽ ፋይል የ ES-module መተግበሪያውን ያስጀምራል)
3. **ማስተካከያዎች (settings)**፦ በ File Manager `industry-directory-node/.env.example` ን ከፍተው ይሙሉትና `.env` በሚል ስም ያስቀምጡት፤ ወይም እነዚያኑ ስሞች በ *Custom environment variables* ስር ያስገቡ። ቢያንስ `DATABASE_URL` ያስፈልጋል። ሆስቲንግ አቅራቢዎ Redis ካልሰጠዎት `REDIS_URL` ን ባዶ ይተዉት።
4. *NPM install* መጫን አያስፈልግም፦ `node_modules` በ zip ውስጥ አለ። (ቢጫኑትም እነዚያኑ ስሪቶች ከኢንተርኔት እንደገና ይጭናል።)
5. **Restart App** ን ይጫኑና `https://your-domain/` ን ይክፈቱ። መተግበሪያው ሰንጠረዦቹን ራሱ ይፈጥራል፤ ወደ ማዋቀሪያ ገጹም ይወስድዎታል።
6. **የመጀመሪያው አስተዳዳሪ**፦ በ File Manager `industry-directory-node/data/setup-key.txt` ን ይክፈቱ፣ ቁልፉን ወደ ማዋቀሪያ ገጹ ይቅዱ፣ የአስተዳዳሪውን የተጠቃሚ ስምና የይለፍ ቃል ይምረጡ። ነባሪ የይለፍ ቃል የለም። አስተዳዳሪው ከተፈጠረ በኋላ የቁልፍ ፋይሉ ይጠፋል።
7. *SSL/TLS Certificates*፦ የ Let's Encrypt ሰርተፍኬትና ወደ HTTPS ማዞርን ያብሩ።

Passenger ከአንድ በላይ የመተግበሪያው ቅጂዎችን ሊያስኬድ ይችላል፤ ክፍለ-ጊዜዎች በመረጃ ቋቱ ወይም በ Redis ውስጥ ስለሚቀመጡ ይህ ችግር አይፈጥርም።

## መንገድ ለ፦ የሲስተም አገልግሎትና የ Plesk proxy (root SSH)

1. **Node.js**፦ የ Plesk Node.js extension Node ን በ `/opt/plesk/node/<version>/bin/node` አስቀድሞ ይጭናል። ወይም Node.js 24/26 LTS ን ከ Linux ስርጭትዎ ወይም ከ NodeSource ይጫኑ። ለማረጋገጥ፦ `node -v`።
2. **Redis** (በዚህ መንገድ ይመከራል)፦ `apt install redis-server` (Debian/Ubuntu) ወይም `dnf install redis` (Alma/Rocky)። በማስተካከያ ፋይሉ (`/etc/redis/redis.conf` ወይም `/etc/redis.conf`) ውስጥ `bind 127.0.0.1 ::1` እንዳለ ይተዉት፣ `requirepass ረጅም-የይለፍ-ቃል` ይጨምሩ። ከዚያ `systemctl enable --now redis-server` (በ Alma/Rocky አገልግሎቱ `redis` ይባላል)።
3. ይፍቱና ይጫኑ፦
   ```
   unzip industry-directory-node-1.0.0.zip && cd industry-directory-node
   sudo bash deploy/install.sh
   ```
   ይህ መተግበሪያውን ወደ `/opt/industry-directory` ይገለብጣል፣ `industry` የሚባል የሲስተም ተጠቃሚ ይፈጥራል፣ `industry-directory` የሚባለውን አገልግሎት ይጭናል። ሲያዘምኑ `.env` ና `data/` አይነኩም።
4. `/opt/industry-directory/.env` ን ያስተካክሉ፦ `DATABASE_URL`፣ `REDIS_URL=redis://:ረጅም-የይለፍ-ቃል@127.0.0.1:6379`፣ `PORT=3000`።
5. `sudo systemctl start industry-directory` ን ያስኪዱና በ `journalctl -u industry-directory -e` ውስጥ "Listening on" መኖሩን ያረጋግጡ።
6. በ Plesk፦ *Websites & Domains > (ዶሜይኑ) > Apache & nginx Settings > Additional directives for HTTPS* ውስጥ የ `deploy/plesk-apache-directives.txt` ን ይዘት ይለጥፉ (nginx ብቻ ለሚጠቀሙ ዶሜይኖች፦ `deploy/plesk-nginx-directives.txt`)።
7. `https://your-domain/` ን ከፍተው በ `/opt/industry-directory/data/setup-key.txt` ውስጥ ባለው ቁልፍ አስተዳዳሪውን ይፍጠሩ።

## መንገድ ሐ፦ Docker (መተግበሪያ + MariaDB + Redis)

የ compose ፋይሉ ይፋዊዎቹን `node:26`፣ `mariadb:11.8` እና `redis:8` images ይጠቀማል፤ የተፈታውን መተግበሪያ ለንባብ ብቻ (read-only) ያያይዛል፤ ስለዚህ ምንም image አይገነባም።

1. ጥቅሉን በሰርቨሩ ላይ ይፍቱ፤ ከዚያ፦
   ```
   cd industry-directory-node/deploy/docker
   cp .env.example .env      # ሦስቱን የይለፍ ቃሎች ያስገቡ (ፊደልና ቁጥር ብቻ)
   docker compose up -d
   ```
   Redis ከውጭ አይደረስበትም፤ መተግበሪያው የሚያዳምጠው በ `127.0.0.1:3000` (`APP_PORT`) ላይ ብቻ ነው።
2. በ Plesk፦ *Websites & Domains > (ዶሜይኑ) > Docker Proxy Rules > Add Rule*፦ URL `/`፣ container `industry-directory-app-1`፣ port `3000`። Plesk ከሌለ በ `deploy/plesk-nginx-directives.txt` ውስጥ ያሉትን የ proxy መስመሮች ይጠቀሙ።
3. የማዋቀሪያ ቁልፉ፦ `docker compose exec app cat /data/setup-key.txt`።

የ Plesk *Docker > Stacks* የ compose ፋይል ማስጀመር ይችላል፤ ነገር ግን ወደ መተግበሪያው ፎልደር የሚጠቁመውን `../..` የሚለውን አንጻራዊ መንገድ እንዴት እንደሚተረጉመው እርግጠኛ አይደለሁም። የመተግበሪያው container ፋይሎቹን ካላገኘ `../..` ን በ `industry-directory-node` ፎልደር ሙሉ መንገድ ይተኩት፤ ወይም ከላይ እንደተገለጸው በ SSH ያስጀምሩት።

---

## ከተጫነ በኋላ

- **ተጠቃሚዎችና ሚናዎች**፦ አስተዳዳሪው ተጠቃሚዎችን በሰው ምልክቱ > *ተጠቃሚዎች* ስር ይጨምራል። አዲስ ተጠቃሚ አንድ ጊዜ ብቻ የሚታይ ጊዜያዊ የይለፍ ቃል ያገኛል፤ በመጀመሪያ ሲገባም መቀየር አለበት።
  - አስተዳዳሪ፦ ሁሉንም፣ መሰረዝን፣ የይዘት ገጹንና ተጠቃሚዎችን ጨምሮ።
  - አርታዒ፦ ድርጅቶችን መመዝገብና ማስተካከል፣ ከ Excel ማስገባት፤ መሰረዝ አይችልም።
  - ተመልካች፦ መመልከት ብቻ። `PUBLIC_READ=false` ካልሆነ በስተቀር ያልገቡ ጎብኚዎችም ተመልካች ናቸው።
- **የሙከራ መረጃ**፦ ከመጀመሪያው ማስጀመር በፊት `SEED_ON_FIRST_START=true` ካደረጉ፣ ከ claude.ai ገጹ የመጡት 3 የሙከራ ድርጅቶችና የመነሻ ገጹ ጽሑፍ ይገባሉ (ሎጎዎች አልተካተቱም)። ወይም ድርጅቶቹን ከ claude.ai ገጹ ወደ Excel ልከው እዚህ *ከExcel አስገባ* ን ይጠቀሙ።
- **API**፦ `/api/docs` (Swagger UI) እና `/api/openapi.json`። በ `OPENAPI_DOCS=false` ማጥፋት ይቻላል።
- **መጠባበቂያ (backup)**፦ የመረጃ ቋቱ (Plesk *Databases > Export dump* ወይም `mysqldump`) እና የመረጃ ማስቀመጫ ፎልደሩ።

## ማዘመን

የፕሮግራም ፋይሎቹን (`dist`፣ `web`፣ `prisma`፣ `node_modules`፣ `app.cjs`፣ `package*.json`) በአዲሱ zip ፋይሎች ይተኩ፣ `.env` ና `data/` ን እንዳሉ ይተዉ፣ ከዚያ እንደገና ያስጀምሩ። አዲስ የመረጃ ቋት ለውጦች ሲጀምር ይተገበራሉ (`AUTO_MIGRATE=true`)። መንገድ ለ፦ ከአዲሱ ፎልደር `sudo bash deploy/install.sh` ን ያስኪዱ።

## ትዕዛዞች (በ SSH፣ በመተግበሪያው ፎልደር ውስጥ)

| ትዕዛዝ | የሚሠራው |
|---|---|
| `node dist/cli.js check` | የመረጃ ቋቱንና የ Redis ማስተካከያዎችን ይፈትሻል |
| `node dist/cli.js migrate` | ሰንጠረዦቹን ይፈጥራል ወይም ያዘምናል (ሲጀምርም ይደረጋል) |
| `node dist/cli.js seed` | የሙከራ መረጃውን ባዶ በሆነ የመረጃ ቋት ውስጥ ያስገባል |
| `node dist/cli.js create-admin <user> "<ሙሉ ስም>"` | ጊዜያዊ የይለፍ ቃል ያለው አስተዳዳሪ ይጨምራል (መግባት ካልቻሉ) |
| `node dist/cli.js reset-password <user>` | ለተጠቃሚው አዲስ ጊዜያዊ የይለፍ ቃል ይሰጣል |

## አብሮ የተሠሩ የደኅንነት ጥበቃዎች

የይለፍ ቃሎች በ argon2id ይመሰጠራሉ (hash)፤ ነባሪ የይለፍ ቃል የለም። የመግቢያ ክፍለ-ጊዜ በዘፈቀደ በሚፈጠር HttpOnly cookie (SameSite=Lax፣ በ HTTPS ላይ Secure) ይያዛል፤ ለ2 ሰዓት ጥቅም ላይ ካልዋለ ወይም 12 ሰዓት ሲሞላው ያበቃል፤ የይለፍ ቃል ሲቀየር፣ ሲታደስ፣ ሚና ሲቀየር ወይም መለያ ሲታገድ በሁሉም መሣሪያዎች ላይ ያበቃል። እያንዳንዱ ለውጥ የ CSRF ቁልፍና ከዚያው ድረ-ገጽ የመጣ መሆንን ይጠይቃል። መግባት በ15 ደቂቃ ውስጥ ለአንድ ተጠቃሚ 5፣ ለአንድ አድራሻ 20 የተሳሳቱ ሙከራዎች ብቻ ይፈቀዳሉ፤ ተጨማሪ የጥያቄ ገደቦችም አሉ። ሚናዎች በእያንዳንዱ ጥያቄ ላይ በሰርቨሩ ይረጋገጣሉ። ምስሎች በይዘታቸው ይፈተሻሉ፣ በተወሰነ ዓይነትም ይቀርባሉ። እያንዳንዱ ለውጥ በለውጥ መዝገብ ውስጥ ይጻፋል (በሰው ምልክቱ ምናሌ ውስጥ *የለውጥ መዝገብ*)።

## ችግር ሲያጋጥም

- **"Could not connect to the database"**፦ `DATABASE_URL` ን፣ ተጠቃሚው በመረጃ ቋቱ ላይ ፈቃድ እንዳለው ያረጋግጡ። MySQL 8 በሌላ ሰርቨር ላይ ከሆነ `?ssl=true` ይጨምሩ።
- **የማዋቀሪያ ገጹ አስተዳዳሪ አስቀድሞ አለ ይላል**፦ ይግቡ፤ ወይም በ SSH `create-admin` ን ይጠቀሙ።
- **ከ proxy ጀርባ ሆኖ ከእያንዳንዱ ጥያቄ በኋላ ይወጣል**፦ `TRUST_PROXY=1` ን እና በ proxy መመሪያዎቹ ውስጥ ያለውን የ `X-Forwarded-Proto` መስመር እንዳለ ይተዉ።
- **Plesk "require() of ES Module is not supported" ያሳያል**፦ የማስጀመሪያ ፋይሉ `dist/main.js` ሳይሆን `app.cjs` መሆን አለበት።
