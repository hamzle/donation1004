# 서울 라이드·로컬 케어

설치나 빌드는 필요하지 않습니다. ES 모듈을 사용하므로 로컬 웹 서버로 실행하세요.

```powershell
npm.cmd run start
```

실행 후 `http://localhost:8000`을 엽니다.

기본 실행 포트는 8080입니다. 다른 포트는 `npm.cmd run build` 뒤 `node dist/server.js 8000`처럼 지정할 수 있습니다.

## 환경 변수와 Supabase

로컬 Supabase 설정은 `.env`에 두며 Git에서는 제외됩니다. 시작할 때는 `.env.example`을 복사해 `.env`를 만드세요. 다만 현재 앱은 빌드 도구가 없는 정적 웹 앱이므로 `.env` 값을 브라우저 코드에서 직접 읽지 않습니다.

`SUPABASE_PUBLISHABLE_KEY`는 공개 클라이언트 키로, 앱이 Supabase에 직접 연결하면 브라우저에서 확인될 수 있습니다. 데이터 보호는 Supabase RLS 정책으로 처리해야 합니다. `service_role` 등의 비밀 키는 프런트엔드나 정적 파일 경로에 절대 넣지 말고, 서버 또는 Supabase Edge Function에서만 사용하세요.

## 회원가입과 포인트 프로필 설정

Supabase Dashboard의 SQL Editor에서 `supabase/schema.sql`을 한 번 실행하세요. 이 스키마는 회원가입 시 닉네임·이메일과 **500P 웰컴 포인트**가 담긴 `profiles` 행을 한 번만 자동 생성하고, 본인의 프로필만 읽을 수 있도록 RLS를 설정합니다. 가입 → 이메일 인증 → 로그인 뒤 메인 화면에서 500P를 확인할 수 있습니다.

이메일 인증을 켠 경우 회원가입 뒤 발송된 이메일을 먼저 인증해야 합니다. Supabase Authentication 설정의 Redirect URL에는 개발 주소 `http://127.0.0.1:8000`을 등록하세요.

이메일 인증은 SQL이 아니라 Supabase Dashboard에서 설정합니다. **Authentication → Providers → Email**에서 **Confirm email**을 켜고, **Authentication → URL Configuration**의 Site URL과 Redirect URLs에 `http://127.0.0.1:8000`을 추가하세요.

호스팅된 Supabase의 기본 메일 발송기는 테스트용입니다. 조직 팀원의 이메일에만 발송되며 프로젝트 전체에서 시간당 2통으로 제한됩니다. 일반 사용자에게 인증 메일을 보내려면 **Project Settings → Authentication → SMTP Settings**에서 Resend, Brevo, SendGrid 등의 Custom SMTP를 설정해야 합니다.

- `index.html` — 페이지 구조
- `styles.css` — 데스크톱 및 모바일 레이아웃
- `app.js` — 애플리케이션 진입점
- `js/application.js` — 화면 렌더링, 상태, 사용자 상호작용
- `js/course-planner.js` — 요청 문장 해석, 코스 추천, 조건 경고
- `js/map-canvas.js` — 코스 지도 캔버스 렌더링

TypeScript 소스는 `src/`에 있습니다.

- `src/js/application.ts` — 상태, 화면 조정, 이벤트 연결
- `src/js/auth-client.ts` — Supabase 인증·프로필 통신
- `src/js/course-planner.ts` — 코스 요청 해석과 조건 검사
- `src/js/map-canvas.ts` — 지도 캔버스 그림
- `src/js/icons.ts` — SVG 아이콘 레지스트리
- `src/js/ui.ts` — HTML 생성 및 표시 유틸리티
- `assets/han-river.webp` — 한강 배경 생성 이미지

## 공공데이터포털 관광 데이터 연동

코스 검색은 서버의 `/api/playmcp/plan`을 통해 공공데이터포털의 한국관광공사 국문 관광정보 서비스를 호출합니다. 인증키를 프런트엔드에 노출하지 않습니다. `.env`에 아래 값을 추가하세요.

```env
PUBLIC_DATA_API_KEY=<공공데이터포털 서비스키>
```

Cloud Function은 Firebase Secret Manager의 `DATA_GO_KR_SERVICE_KEY`로 공공데이터포털에 인증합니다. 사용자 프롬프트를 기준으로 서울 관광지·행사 데이터를 실제 결과 화면에 표시합니다.
