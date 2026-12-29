# የኢንዱስትሪ ማውጫ 2.0.0፦ በPlesk ላይ መጫን (Node 22፣ MySQL 8)

በእውነተኛ Plesk ሰርቨር ላይ ገና አልተሞከረም። ከእያንዳንዱ እርምጃ በኋላ ውጤቱን ያረጋግጡ።

## ከመጀመርዎ በፊት
- የPlesk ሰርቨሩ Linux ሲሆን የNode.js extension እንዳለው ያረጋግጡ።
- ለዚህ አፕ የራሱ ዶሜይን ወይም subdomain ይጠቀሙ (በንዑስ አቃፊ `/...` ላይ አይሠራም)።

## 1. የመረጃ ቋት
Databases > Add Database፦ አዲስ መረጃ ቋትና ተጠቃሚ ይፍጠሩ። የይለፍ ቃሉን ከፊደልና ከቁጥር ብቻ ቢያደርጉት የ`DATABASE_URL` ስህተት ይቀንሳል።

## 2. SSL
SSL/TLS Certificates፦ Let's Encrypt ያብሩና ወደ HTTPS ማዞርን (redirect) ያንቁ።

## 3. ፋይሎች
1. በዶሜይኑ ዋና አቃፊ (ከ`httpdocs` አጠገብ) `industry-directory` የተባለ አቃፊ ይፍጠሩ።
2. ዚፑን እዚያ ውስጥ ይጫኑና Extract ያድርጉ። `app.cjs` በቀጥታ `industry-directory/app.cjs` መሆን አለበት።
3. ከአቃፊው **አጠገብ** (ውስጡ ሳይሆን) `industry-directory.env` ይፍጠሩ፤ የ`.env.example`ን ይዘት ቀድተው `DATABASE_URL` ያስተካክሉ።

## 4. Node.js
Node.js > Enable Node.js፦

| ቅንብር | ዋጋ |
|---|---|
| Node.js version | 22 |
| Application mode | production |
| Application root | `/industry-directory` |
| Document root | `/industry-directory/public` |
| Application startup file | `app.cjs` |

**NPM install አያስፈልግም።** Restart App ይጫኑ።

## 5. የመጀመሪያ አስተዳዳሪ
1. `https://your-domain/api/health` ይክፈቱ፤ `"ok":true` መታየት አለበት።
2. File Manager ውስጥ `industry-directory-data/setup-key.txt` ይክፈቱ።
3. `https://your-domain/setup/` ላይ ቁልፉን አስገብተው አስተዳዳሪ ይፍጠሩ።

## 6. ከተጫነ በኋላ ማረጋገጫ
- [ ] ግቡ፣ ውጡ፣ ዳግም ግቡ።
- [ ] አንድ የሙከራ ድርጅት ከምስል ጋር ይመዝግቡ፣ ያርሙ፣ ከዚያ ይሰርዙ።
- [ ] Excel እና CSV ያውርዱ።
- [ ] የለውጥ መዝገቡ (Change log) ውስጥ የሚታየው IP የእርስዎ መሆኑን ያረጋግጡ። `127.0.0.1` ወይም የሰርቨሩ IP ከሆነ `TRUST_PROXY=2` አድርገው ዳግም ያስጀምሩ።
- [ ] በPlesk የመረጃ ቋቱንና `industry-directory-data` አቃፊን የሚያካትት የታቀደ ምትኬ ያዘጋጁ።

## ችግር ሲያጋጥም
ስህተቱን በDomain > Logs ወይም በNode.js ገጽ ላይ ይፈልጉ።

| ምልክት | ምክንያትና መፍትሔ |
|---|---|
| `Check DATABASE_URL` | ተጠቃሚ፣ የይለፍ ቃል ወይም የመረጃ ቋት ስም ያረጋግጡ። ልዩ ምልክቶች መመስጠር አለባቸው (`@` → `%40`፣ `#` → `%23`)። |
| `DATABASE_URL is not set` | የ`industry-directory.env` ስምና ቦታ ያረጋግጡ። |
| `cannot write to the data folder` | `DATA_DIR` ወደሚጻፍበት አቃፊ ያዙሩ። |
| ሲገቡ `csrf` ስህተት ወይም ወዲያው መውጣት | ገጹ በHTTPS መከፈቱን ያረጋግጡ። |

## ማሻሻል
ምትኬ ይውሰዱ፣ የ`industry-directory` አቃፊ ፋይሎችን በአዲሱ ዚፕ ይተኩና Restart App ይጫኑ። `industry-directory.env` እና `industry-directory-data` አይነኩም።

## የይለፍ ቃል መርሳት (SSH ካለዎት)
`node cli.cjs reset-password <user>`። SSH ከሌለዎት ሁለተኛ አስተዳዳሪ መለያ አስቀድመው ይፍጠሩ።
