# 여행 스케줄 — 설치·배포 가이드

둘이 함께 짜는 여행 일정 웹앱(PWA)입니다. 아이폰과 삼성(안드로이드) 폰에서 **홈 화면에 설치**해 앱처럼 씁니다.

- 국내 여행 → **네이버 지도**, 해외 여행 → **구글 지도** (여행 만들 때 자동 선택, 바꿀 수 있음)
- 시간대별 일정, 숙소(체크인·체크아웃)·식당·관광지를 **지도 공유 링크를 붙여넣어** 등록
- 한 여행은 **최대 2명**이 동시에 편집 (서버 보안 규칙으로 3명째는 들어올 수 없음)
- 상대가 고치고 있는 일정에 **“OO 편집 중”** 표시, 접속 상태, 최근 변경 내역
- 인터넷이 끊겨도 보기·수정 가능, 연결되면 자동 동기화

> 키를 넣기 전에는 **데모 모드**로 열립니다(예시 여행 2개, 이 기기에만 저장). 화면부터 확인해 볼 수 있어요.

---

## 전체 순서 (약 1시간)

1. Firebase 만들기 (데이터 저장·동시 편집) — 무료
2. GitHub에 올리고 Vercel로 배포 (앱 주소 생성) — 무료
3. 네이버 지도 키 발급 (국내 여행용)
4. 구글 지도 키 발급 (해외 여행용)
5. Vercel에 키 넣고 다시 배포
6. 두 사람 폰에 설치하고 초대

PC에 아무것도 설치하지 않고 웹 화면만으로 할 수 있습니다. (직접 코드를 고쳐 보려면 맨 아래 ‘PC에서 실행하기’ 참고)

---

## 1. Firebase 만들기

1. https://console.firebase.google.com 접속 → 구글 계정으로 로그인 → **프로젝트 추가** → 이름 `travel-schedule` 등 → 만들기 (Google 애널리틱스는 꺼도 됩니다)
2. 프로젝트 홈에서 **`</>` (웹) 앱 추가** → 앱 닉네임 입력 → 등록
   → 화면에 나오는 `firebaseConfig`의 값 6개(apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId)를 메모장에 복사해 둡니다.
3. 왼쪽 메뉴 **빌드 → Authentication → 시작하기 → 로그인 방법 → 익명 → 사용 설정 → 저장**
4. 왼쪽 메뉴 **빌드 → Firestore Database → 데이터베이스 만들기**
   - 위치: `asia-northeast3 (Seoul)` 권장
   - **프로덕션 모드**로 시작
5. Firestore의 **규칙** 탭 → 내용을 모두 지우고 이 폴더의 `firestore.rules` 파일 내용을 그대로 붙여넣기 → **게시**

## 2. GitHub에 올리고 Vercel로 배포

1. https://github.com 가입/로그인 → 오른쪽 위 **+ → New repository** → 이름 `travel-schedule`, **Private** 선택 → Create
2. 만들어진 저장소 화면에서 **uploading an existing file** 클릭 → 이 폴더 안의 파일과 폴더를 전부 끌어다 놓기 (`node_modules` 폴더는 없어야 합니다) → **Commit changes**
3. https://vercel.com → **Continue with GitHub**로 가입(Hobby, 무료) → **Add New… → Project** → 방금 만든 저장소 **Import**
4. **Environment Variables** 칸에 1단계에서 복사한 값을 아래 이름으로 넣습니다.

   | 이름 | 값 |
   |---|---|
   | `VITE_FIREBASE_API_KEY` | apiKey |
   | `VITE_FIREBASE_AUTH_DOMAIN` | authDomain |
   | `VITE_FIREBASE_PROJECT_ID` | projectId |
   | `VITE_FIREBASE_STORAGE_BUCKET` | storageBucket |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | messagingSenderId |
   | `VITE_FIREBASE_APP_ID` | appId |

5. **Deploy** → 1~2분 뒤 앱 주소가 생깁니다. 예: `https://travel-schedule-abc.vercel.app` (이 주소를 메모)
   - 이 상태에서도 앱은 동작합니다. 지도만 “키가 설정되지 않았어요”로 나옵니다.

## 3. 네이버 지도 키 (국내 여행)

1. https://www.ncloud.com 가입/로그인 → 콘솔 → **Maps** 서비스로 이동 → **Application 등록**
2. 사용할 API: **Dynamic Map**, **Geocoding** 체크
3. **Web 서비스 URL**에 2단계의 앱 주소(예: `https://travel-schedule-abc.vercel.app`)를 등록
   (PC에서 실행해 볼 거라면 `http://localhost:5173`도 추가)
4. 등록 후 나오는 **Client ID**를 복사 → 환경변수 `VITE_NAVER_MAP_KEY_ID`

> 네이버 클라우드는 결제수단 등록을 요구할 수 있습니다. Dynamic Map·Geocoding의 무료 이용량은 **대표 계정**에만 주어지니, 대표 계정으로 등록하세요.

## 4. 구글 지도 키 (해외 여행)

1. https://console.cloud.google.com → 위쪽 프로젝트 선택에서 **1단계의 Firebase 프로젝트**를 고릅니다 (같은 프로젝트를 써도 됩니다)
2. **결제** 메뉴에서 결제 계정 연결 (구글 지도는 결제 계정이 있어야 동작합니다. 매달 API별 무료 사용량이 있어 둘이 쓰는 정도는 보통 무료 범위 안입니다. **예산 알림**을 1,000원 정도로 걸어 두면 안심)
3. **API 및 서비스 → 라이브러리**에서 **Maps JavaScript API**, **Geocoding API**를 각각 **사용**
4. **API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → API 키**
   - 키 수정 → **애플리케이션 제한사항: 웹사이트** → `https://travel-schedule-abc.vercel.app/*` 추가 (PC 실행용으로 `http://localhost:5173/*`도)
   - **API 제한사항**: Maps JavaScript API, Geocoding API만 선택 → 저장
   - 키를 복사 → 환경변수 `VITE_GOOGLE_MAPS_API_KEY`
5. (권장) **Google Maps Platform → 지도 관리 → 지도 ID 만들기** (유형: JavaScript) → 만든 ID → 환경변수 `VITE_GOOGLE_MAP_ID`
   - 이 단계를 건너뛰면 테스트용 `DEMO_MAP_ID`로 동작합니다.

## 5. Vercel에 키 넣고 다시 배포

1. Vercel 프로젝트 → **Settings → Environment Variables**에 3·4단계 값 추가
   - `VITE_NAVER_MAP_KEY_ID`, `VITE_GOOGLE_MAPS_API_KEY`, (선택) `VITE_GOOGLE_MAP_ID`
2. **Deployments** 탭 → 맨 위 배포의 **⋯ → Redeploy** (환경변수는 다시 배포해야 반영됩니다)

## 6. 폰에 설치하고 초대하기

**아이폰 (본인)**
1. **Safari**로 앱 주소 열기 → 아래쪽 **공유 버튼 → 홈 화면에 추가**
2. 홈 화면의 ‘여행 스케줄’ 아이콘으로 실행 → 이름 입력 → **새 여행 만들기**
3. 여행 화면 오른쪽 위 사람 아이콘 → **함께 편집 → 카카오톡·문자로 초대 보내기**

> 꼭 홈 화면 아이콘으로 열어서 시작하세요. 아이폰은 Safari와 홈 화면 앱의 저장 공간이 따로라서, Safari에서 만든 여행은 홈 화면 앱에 안 보입니다.

**삼성 폰 (동행자)**
1. **크롬**(또는 삼성 인터넷)으로 앱 주소 열기 → 메뉴 **⋮ → 홈 화면에 추가 / 앱 설치**
2. 홈 화면 아이콘으로 실행 → 이름 입력 → **초대 코드로 참여하기** → 받은 6자리 코드 입력

---

## 사용법

- **장소 등록**: 네이버 지도 앱(해외는 구글 지도 앱)에서 장소 → **공유 → 복사** → 여행 스케줄의 **일정 추가 → 붙여넣기**
  → 이름·주소·위치·종류(숙소/식당/관광/이동)가 자동으로 채워집니다. 위치를 못 찾으면 **지도에서 지정**으로 직접 핀을 놓으세요.
- **예약 링크** 등은 ‘추가 링크’에 붙여 둘 수 있습니다 (최대 5개).
- **숙소**는 체크인 날에 보이고, 체크아웃 날에도 ‘체크아웃’ 줄이 자동으로 생깁니다.
- **지도 보기**: 일정 화면의 ‘지도’ → 그날 동선이 번호 순서로 표시 → **길찾기**는 네이버 지도/구글 지도 앱으로 열립니다.
- **2명 제한**: 동행자가 이미 있으면 초대 코드가 막힙니다. 여행을 만든 사람이 ‘내보내기’하면 다시 초대할 수 있어요.

## 알아둘 점

- 로그인은 **익명 계정 + 이름**입니다. 앱을 지우거나 브라우저 데이터를 지우면 그 폰의 계정이 사라져요. 이때는 상대가 다시 초대하면 됩니다(일정은 그대로).
- 둘이 **같은 일정을 동시에** 고치면 나중에 저장한 내용이 남습니다. 그래서 상대가 고치는 중인 일정에는 분홍색 “편집 중” 표시가 뜹니다.
- 시간은 모두 **현지 시간**으로 적습니다(시차 계산 없음).
- 앱을 고쳐서 GitHub에 다시 올리면 Vercel이 자동 배포하고, 폰의 앱도 다음 실행 때 자동으로 새 버전이 됩니다.

---

## PC에서 실행하기 (선택, 개발용)

1. https://nodejs.org 에서 **LTS** 설치
2. 이 폴더에서 명령 프롬프트(또는 PowerShell) 열기
3. `.env.example`을 복사해 `.env`로 이름 바꾸고 값 채우기 (비워 두면 데모 모드)
4. 실행
   ```
   npm install
   npm run dev
   ```
5. 브라우저에서 `http://localhost:5173` (같은 와이파이의 폰에서는 화면에 나오는 Network 주소로 접속)

그 밖의 명령: `npm test` (자동 테스트), `npm run typecheck` (타입 검사), `npm run build` (배포용 빌드)

## 폴더 구조

```
api/resolve.ts          짧은 지도 링크(naver.me, maps.app.goo.gl)를 따라가 이름·좌표를 알아내는 서버 함수 (Vercel)
firestore.rules         Firestore 보안 규칙 (멤버 2명 제한, 초대 코드 참여)
src/App.tsx             화면 이동(해시 라우터)과 로그인 상태
src/screens/            홈, 새 여행, 초대 참여, 일정 타임라인, 지도, 일정 추가/수정, 함께 편집
src/components/         지도(네이버/구글), 위치 지정, 아이콘, 공통 UI
src/lib/firebaseStore.ts  Firebase 저장소 (실시간 동기화·편집 중 표시·접속 상태)
src/lib/demoStore.ts      데모 저장소 (키 없이 화면 체험)
src/lib/linkParse.ts      공유 텍스트·링크 해석 (이름·주소·좌표·지도 종류)
src/lib/maps.ts           지도 불러오기, 주소→좌표, 길찾기 링크
```

## 데이터 구조 (Firestore)

```
trips/{tripId}                 여행: 제목, 여행지, 국내/해외, 지도 종류, 날짜, 멤버(최대 2), 초대 코드, 접속 시각
trips/{tripId}/items/{itemId}  일정: 날짜, 시간, 종류, 이름, 주소, 좌표, 지도 링크, 추가 링크, 메모, 체크아웃, 편집 중 표시
trips/{tripId}/activity/{id}   최근 변경 내역
invites/{code}                 초대 코드 → 여행 ID
```
