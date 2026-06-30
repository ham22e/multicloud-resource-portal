# Frontend Guide

이 문서는 프론트엔드의 기능별 코드 위치와 역할을 빠르게 찾기 위한 가이드입니다.  
목적은 "이 기능이 어디서 시작되고, 어떤 컴포넌트/훅/API를 따라가면 되는지"를 바로 찾게 하는 것입니다.

## 기본 실행
```bash
cd front
npm install
npm run dev

# 배포 빌드
npm run build
```

## 라우트 구조
- 라우터 진입점: [`router.tsx`](./src/app/router.tsx)
- 인증 레이아웃: [`AuthLayout.tsx`](./src/app/layouts/AuthLayout.tsx)
- 앱 레이아웃: [`AppLayout.tsx`](./src/app/layouts/AppLayout.tsx)

주요 라우트:
- `/login`: [`LoginPage.tsx`](./src/pages/LoginPage.tsx)
- `/register`: [`RegisterPage.tsx`](./src/pages/RegisterPage.tsx)
- `/accounts`: [`DashboardPage.tsx`](./src/pages/DashboardPage.tsx)
- `/firewall/rules`: [`FirewallRulesPage.tsx`](./src/pages/FirewallRulesPage.tsx)
- `/resources`: [`AccountResourcesPage.tsx`](./src/pages/AccountResourcesPage.tsx)
- `/resources/kt`: [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx)

## 빠른 기능 탐색

README를 처음 볼 때는 아래 순서로 읽는 것을 권장합니다.

1. 기능부터 찾기
- [로그인 / 회원가입](#1-로그인--회원가입)
- [계정 선택 / 계정 관리](#2-계정-선택--계정-관리)
- [NCP 자원조회 메인 페이지](#4-ncp-자원조회-메인-페이지)
- [NCP 생성 / 업로드 / 보조 모달](#6-ncp-생성--업로드--보조-모달)
- [NCP Cloud Insight](#7-ncp-cloud-insight)
- [NCP 서버 관련 특수 기능](#8-ncp-서버-관련-특수-기능)
- [KT 자원조회 메인 페이지](#9-kt-자원조회-메인-페이지)
- [KT 생성 모달](#11-kt-생성-모달)
- [KT Monitoring](#12-kt-monitoring)
- [방화벽 룰 조회](#13-방화벽-룰-조회)

2. 그 다음 공통 규칙 확인
- [상태 저장 위치](#상태-저장-위치)
- [백엔드 연동 포인트](#백엔드-연동-포인트)
- [공통 컴포넌트 사용 규칙](#공통-컴포넌트-사용-규칙)
- [상태 관리 규칙](#상태-관리-규칙)
- [API 작성 규칙](#api-작성-규칙)
- [자원 정의 규칙](#자원-정의-규칙)

## 공통 동작

### 인증 / 세션
- 로그인 API: [`auth/api.ts`](./src/features/auth/api.ts)
- 로그인 폼: [`LoginForm.tsx`](./src/features/auth/components/LoginForm.tsx)
- 회원가입 폼: [`RegisterForm.tsx`](./src/features/auth/components/RegisterForm.tsx)
- 토큰 / username 저장: [`storage.ts`](./src/shared/lib/storage.ts)
- 보호 라우트 / 세션 만료 처리: [`Guard.tsx`](./src/shared/components/Guard.tsx)

핵심 역할:
- 로그인/회원가입 요청
- 토큰 저장 및 만료 시각 관리
- 로그인 username 저장
- 세션 만료 시 로그인 화면 복귀
- 계정 캐시 초기화와 연동

### 공통 API 호출
- 공통 fetch 래퍼: [`client.ts`](./src/shared/api/client.ts)
- 에러 메시지 정리: [`error.ts`](./src/shared/lib/error.ts)
- 비동기 유틸: [`async.ts`](./src/shared/lib/async.ts)

핵심 역할:
- 공통 JSON 요청/응답 처리
- 오류 메시지 표준화
- `X-Account-Id` 헤더 자동 부착

### 계정 로컬 상태 / 계정 API
- 활성 계정 저장: [`accountStorage.ts`](./src/features/accounts/accountStorage.ts)
- 계정 API: [`accounts/api.ts`](./src/features/accounts/api.ts)
- 계정 타입 정의: [`accounts/types.ts`](./src/features/accounts/types.ts)
- 계정 쿼리: [`accounts/queries.ts`](./src/features/accounts/queries.ts)

핵심 역할:
- 현재 선택한 계정 요약 저장
- 계정 목록 캐시
- 계정 추가/수정/삭제/선택 API 호출
- Topbar / Dashboard / 리소스 페이지 간 계정 상태 공유

## 상태 저장 위치

### 브라우저 저장소
- 인증 토큰 / 만료 시각 / 로그인 username: [`storage.ts`](./src/shared/lib/storage.ts)
- 활성 계정 ID / alias / provider / region 요약: [`accountStorage.ts`](./src/features/accounts/accountStorage.ts)
- 계정 목록 메모리 캐시: [`accounts/api.ts`](./src/features/accounts/api.ts)

### URL(search params)
- NCP 자원조회 페이지 상태: [`AccountResourcesPage.tsx`](./src/pages/AccountResourcesPage.tsx), [`useNcpPageRouteState.ts`](./src/pages/ncp-resources/hooks/useNcpPageRouteState.ts)
- KT 자원조회 mode / view 상태: [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx)
- 방화벽 룰 검색/정렬/페이지: [`FirewallRulesPage.tsx`](./src/pages/FirewallRulesPage.tsx), [`useQueryState.ts`](./src/shared/hooks/useQueryState.ts)

### 컴포넌트 로컬 상태
- NCP 생성 모달 업로드 파일 / 시트 / 미리보기: [`ResourceImportModal.tsx`](./src/features/network/components/ResourceImportModal.tsx)
- KT 생성 모달 업로드 파일 / 시트 / 미리보기: [`KtExcelCreateModal.tsx`](./src/pages/kt-resources/components/KtExcelCreateModal.tsx)
- NCP 서버 선택 / 액션 상태: [`useNcpServerSelectionState.ts`](./src/pages/ncp-resources/hooks/useNcpServerSelectionState.ts), [`useNcpServerActions.ts`](./src/pages/ncp-resources/hooks/useNcpServerActions.ts)
- KT Monitoring 조회 / 진행률 / 취소 상태: [`useKtMonitoringController.ts`](./src/pages/kt-resources/hooks/useKtMonitoringController.ts)
- NCP Cloud Insight 조회 / 진행률 / 취소 상태: [`useCloudInsightControls.ts`](./src/pages/account-resources/hooks/useCloudInsightControls.ts)

### 참고
- 현재 공통 헤더 `X-Account-Id` 값은 [`storage.ts`](./src/shared/lib/storage.ts) 에서 읽은 로그인 username 기준으로 붙습니다.
- 활성 계정 선택 정보와 `X-Account-Id` 헤더 값은 역할이 다를 수 있으므로 같이 확인해야 합니다.

## 백엔드 연동 포인트

### 인증 / 계정
- 로그인 / 로그아웃 / 회원가입: [`auth/api.ts`](./src/features/auth/api.ts)
- 계정 목록 / 생성 / 수정 / 삭제 / 선택: [`accounts/api.ts`](./src/features/accounts/api.ts)

### 공통 API 진입점
- 일반 JSON API 공통 호출: [`client.ts`](./src/shared/api/client.ts)
- 파일/다운로드/fallback 공통 호출: [`network/api/_shared.ts`](./src/features/network/api/_shared.ts)

### NCP API 연동
- 네트워크/VPC/Subnet/ACG/NAT/NACL/Public IP: [`network/api/network.ts`](./src/features/network/api/network.ts)
- 서버/키 다운로드/접속정보/서버 액션: [`network/api/server.ts`](./src/features/network/api/server.ts)
- 스토리지/NAS: [`network/api/storage.ts`](./src/features/network/api/storage.ts)
- CDB/DB 계열: [`network/api/database.ts`](./src/features/network/api/database.ts)
- Cloud Insight / 관리성 조회: [`network/api/management.ts`](./src/features/network/api/management.ts)
- 엑셀 업로드 / 저장 파일 / 시트 조회 / 샘플 다운로드: [`network/api/util.ts`](./src/features/network/api/util.ts)

### KT API 연동
- KT 리소스 조회 / 생성 / 키 다운로드 / 업로드 / 시트 조회: [`kt-resources/api.ts`](./src/pages/kt-resources/api.ts)

### 쿼리 레이어
- NCP 서버 쿼리: [`network/queries/server.ts`](./src/features/network/queries/server.ts)
- NCP 네트워크 쿼리: [`network/queries/network.ts`](./src/features/network/queries/network.ts)
- NCP 스토리지 쿼리: [`network/queries/storage.ts`](./src/features/network/queries/storage.ts)
- NCP 데이터베이스 쿼리: [`network/queries/database.ts`](./src/features/network/queries/database.ts)
- NCP 관리성/Cloud Insight 쿼리: [`network/queries/management.ts`](./src/features/network/queries/management.ts)

### 헤더 / 세션 연동
- `X-Account-Id` 부착 위치:
  - [`client.ts`](./src/shared/api/client.ts)
  - [`network/api/_shared.ts`](./src/features/network/api/_shared.ts)
  - 일부 직접 `fetch()`를 쓰는 API 파일
- 토큰/username 저장 위치:
  - [`storage.ts`](./src/shared/lib/storage.ts)

### 공통 UI
- Topbar: [`Topbar.tsx`](./src/shared/components/Topbar.tsx)
- 버튼: [`Button.tsx`](./src/shared/components/ui/Button.tsx)
- 입력창: [`Input.tsx`](./src/shared/components/ui/Input.tsx)
- 셀렉트: [`CustomSelect.tsx`](./src/shared/components/ui/CustomSelect.tsx)
- 확인 다이얼로그: [`ConfirmDialog.tsx`](./src/shared/components/ui/ConfirmDialog.tsx)
- 토스트: [`Toast.tsx`](./src/shared/components/ui/Toast.tsx)
- 테이블: [`DataTable.tsx`](./src/shared/components/table/DataTable.tsx)
- 테이블 셀 preset: [`columnPresets.tsx`](./src/shared/components/table/columnPresets.tsx)
- 앱 셸: [`AppShell.tsx`](./src/shared/components/patterns/AppShell.tsx)
- 사이드바: [`Sidebar.tsx`](./src/shared/components/patterns/Sidebar.tsx)

## 공통 컴포넌트 사용 규칙

새 기능이나 화면을 만들 때는 아래 규칙을 우선 따르는 것을 권장합니다.

### 버튼 / 입력 / 셀렉트
- 버튼은 가능하면 [`Button.tsx`](./src/shared/components/ui/Button.tsx) 사용
- 일반 텍스트 입력은 [`Input.tsx`](./src/shared/components/ui/Input.tsx) 우선 사용
- 선택창은 기본적으로 [`CustomSelect.tsx`](./src/shared/components/ui/CustomSelect.tsx) 사용
- 화면마다 `<button>`, `<input>`, `<select>`를 직접 새 스타일로 만들기보다 공통 컴포넌트를 먼저 검토

### 테이블
- 목록 화면은 기본적으로 [`DataTable.tsx`](./src/shared/components/table/DataTable.tsx) 사용
- 컬럼 공통 셀 표현은 [`columnPresets.tsx`](./src/shared/components/table/columnPresets.tsx) 재사용 우선
- 리소스별 컬럼 정의는 각 `resources/*Resource.ts(x)` 또는 KT의 [`tableColumns.tsx`](./src/pages/kt-resources/resources/tableColumns.tsx) 에서 관리
- 테이블 자체 CSS 문제는 [`table.css`](./src/shared/components/table/table.css) 와 페이지 CSS를 같이 확인

### 페이지 패턴
- 리소스 조회 페이지는 toolbar + list section + overlay 패턴을 우선 유지
- NCP는 [`AccountResourcesPage.tsx`](./src/pages/AccountResourcesPage.tsx) 가 오케스트레이션 역할
- KT는 [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx) 가 오케스트레이션 역할
- 새 자원을 붙일 때는 페이지 본문에 직접 구현하기보다 mode별 resource 정의 파일로 분리

### 상태 / API
- 공통 JSON API는 [`client.ts`](./src/shared/api/client.ts) 의 `apiFetch()` 우선 사용
- 파일 업로드/다운로드/시트 조회는 [`network/api/_shared.ts`](./src/features/network/api/_shared.ts) 의 공통 처리 확인 후 구현
- 인증/헤더 관련 값은 [`storage.ts`](./src/shared/lib/storage.ts), [`accountStorage.ts`](./src/features/accounts/accountStorage.ts) 를 먼저 확인

### 스타일
- 공통 UI 스타일은 각 공통 컴포넌트 CSS를 우선 수정
- 페이지 전용 레이아웃/배치는 해당 page CSS에서 관리
- 같은 기능인데 화면마다 다른 톤이 생기지 않도록 기존 패턴을 우선 유지

## 상태 관리 규칙

### URL(search params)에 둘 상태
- 현재 보고 있는 리소스 `mode`
- 지역/리전, VPC, 검색어, 정렬, 페이지
- dashboard/list 같은 화면 분기 상태

기준:
- 새로고침하거나 URL 공유 시 유지되어야 하는 값은 URL에 둡니다.
- NCP는 [`useNcpPageRouteState.ts`](./src/pages/ncp-resources/hooks/useNcpPageRouteState.ts), KT는 [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx) 쪽 패턴을 우선 따릅니다.

### storage에 둘 상태
- 인증 토큰
- 만료 시각
- 로그인 username
- 활성 계정 요약

기준:
- 로그인/계정 컨텍스트처럼 페이지를 벗어나도 유지돼야 하는 값은 storage에 둡니다.
- 관련 파일은 [`storage.ts`](./src/shared/lib/storage.ts), [`accountStorage.ts`](./src/features/accounts/accountStorage.ts) 입니다.

### 컴포넌트 로컬 state에 둘 상태
- 모달 open/close
- 업로드 중 선택한 파일명
- 입력 중인 폼 값
- 일시적인 preview 데이터

기준:
- 화면을 벗어나면 사라져도 되는 임시 값은 컴포넌트 로컬 state에 둡니다.

## API 작성 규칙

### 일반 JSON API
- 가능하면 [`client.ts`](./src/shared/api/client.ts) 의 `apiFetch()`를 사용합니다.
- 공통 에러 처리와 헤더 부착을 재사용하는 것이 기본입니다.

### 파일 업로드 / 다운로드 / 시트 조회
- 가능하면 [`network/api/_shared.ts`](./src/features/network/api/_shared.ts) 의 공통 유틸을 먼저 사용합니다.
- fallback 경로가 필요하면 `_shared.ts` 쪽 상수와 helper를 통해 맞춥니다.

### 직접 `fetch()`가 필요한 경우
- `X-Account-Id` 헤더 누락 여부 확인
- 오류 메시지 정규화 확인
- 응답이 JSON인지 blob인지 명확히 처리

기준:
- 같은 목적의 API가 이미 있으면 새로 작성하기보다 기존 패턴을 우선 재사용합니다.

## 자원 정의 규칙

### NCP
- 자원별 컬럼/표현은 `pages/ncp-resources/resources/*Resource.ts(x)`에서 관리합니다.
- 페이지 본문(`AccountResourcesPage.tsx`)에 자원별 컬럼/표현 로직을 직접 넣지 않는 것을 기본으로 합니다.

### KT
- raw 응답 매핑은 `pages/kt-resources/resources/*.ts`
- 표 컬럼/셀 렌더는 [`tableColumns.tsx`](./src/pages/kt-resources/resources/tableColumns.tsx)
- 화면 오케스트레이션은 [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx)

### 공통 기준
- 자원별 title, column, width, multiline/ellipsis 전략은 자원 정의 파일에서 관리
- 페이지 파일은 조회 흐름과 화면 분기 중심으로 유지
- 테이블 공통 동작은 [`DataTable.tsx`](./src/shared/components/table/DataTable.tsx) 와 shared behavior 파일에서 해결

## 기능별 코드 설명

### 1. 로그인 / 회원가입
주요 화면:
- [`LoginPage.tsx`](./src/pages/LoginPage.tsx)
- [`RegisterPage.tsx`](./src/pages/RegisterPage.tsx)

관련 컴포넌트:
- [`LoginForm.tsx`](./src/features/auth/components/LoginForm.tsx)
- [`RegisterForm.tsx`](./src/features/auth/components/RegisterForm.tsx)
- [`AccountSelectStep.tsx`](./src/features/auth/components/AccountSelectStep.tsx)

관련 API:
- [`auth/api.ts`](./src/features/auth/api.ts)
- [`auth/types.ts`](./src/features/auth/types.ts)

동작 흐름:
- 로그인 화면 진입은 `LoginPage.tsx`에서 시작합니다.
- 실제 입력/검증/submit은 `LoginForm.tsx`가 담당합니다.
- 성공하면 `LoginPage.tsx`에서 토큰 저장, username 저장, 계정 캐시 초기화 후 `/accounts`로 이동합니다.
- 회원가입은 `RegisterPage.tsx` → `RegisterForm.tsx` → `auth/api.ts` 순서로 흐릅니다.

상태 관리:
- 토큰/만료/username은 `storage.ts`에서 저장합니다.

수정할 때 먼저 볼 파일:
- 로그인 흐름 수정: `LoginPage.tsx`, `LoginForm.tsx`
- 응답 파싱 수정: `auth/api.ts`, `auth/types.ts`

### 2. 계정 선택 / 계정 관리
주요 화면:
- [`DashboardPage.tsx`](./src/pages/DashboardPage.tsx)

관련 컴포넌트:
- [`ConnectAccountModal.tsx`](./src/features/accounts/components/ConnectAccountModal.tsx)

관련 데이터/유틸:
- [`accountStorage.ts`](./src/features/accounts/accountStorage.ts)
- [`resourcesData.ts`](./src/features/accounts/resourcesData.ts)
- [`credentialZones.ts`](./src/features/accounts/credentialZones.ts)

동작 흐름:
- `/accounts` 진입 후 `DashboardPage.tsx`가 계정 목록을 불러옵니다.
- 계정 추가는 `ConnectAccountModal.tsx`에서 입력 후 `accounts/api.ts`의 생성 API를 호출합니다.
- `Manage` 클릭 시 `selectAccount()`를 호출하고, `accountStorage.ts`에 활성 계정 정보를 저장한 뒤 NCP 또는 KT 리소스 화면으로 이동합니다.

상태 관리:
- 활성 계정 요약은 `accountStorage.ts`에 저장됩니다.
- 계정 목록은 `accounts/api.ts`의 캐시를 사용합니다.

수정할 때 먼저 볼 파일:
- 계정 목록/선택 UX: `DashboardPage.tsx`
- 계정 생성/수정 폼: `ConnectAccountModal.tsx`
- 선택 저장 구조: `accountStorage.ts`

### 3. Topbar 계정 전환 / 로그아웃
주요 파일:
- [`Topbar.tsx`](./src/shared/components/Topbar.tsx)
- [`Topbar.css`](./src/shared/components/Topbar.css)

연결 API:
- [`accounts/api.ts`](./src/features/accounts/api.ts)
- [`auth/api.ts`](./src/features/auth/api.ts)

동작 흐름:
- `Topbar.tsx`는 현재 로그인 사용자와 활성 계정 정보를 읽어 표시합니다.
- 계정 전환 셀렉트에서 선택하면 `selectAccount()` 호출 → `accountStorage.ts` 갱신 → NCP/KT 리소스 홈으로 이동합니다.
- 로그아웃 버튼은 `auth/api.ts`의 로그아웃 호출 후 저장소와 캐시를 정리합니다.

수정할 때 먼저 볼 파일:
- 계정명/표시 구조: `Topbar.tsx`
- 폭/말줄임/셀렉트 동작: `Topbar.css`, `CustomSelect.tsx`

### 4. NCP 자원조회 메인 페이지
주요 화면:
- [`AccountResourcesPage.tsx`](./src/pages/AccountResourcesPage.tsx)

관련 구성:
- 헤더: [`NcpResourceHeader.tsx`](./src/pages/ncp-resources/components/NcpResourceHeader.tsx)
- 툴바: [`NcpResourceToolbar.tsx`](./src/pages/ncp-resources/components/NcpResourceToolbar.tsx)
- 리스트/페이지네이션: [`NcpResourceListSection.tsx`](./src/pages/ncp-resources/components/NcpResourceListSection.tsx)
- 대시보드: [`NcpDashboard.tsx`](./src/pages/ncp-resources/components/NcpDashboard.tsx)
- 오버레이 묶음: [`AccountResourceOverlays.tsx`](./src/pages/account-resources/components/AccountResourceOverlays.tsx)

핵심 훅:
- [`useNcpResourcePageController.ts`](./src/pages/ncp-resources/hooks/useNcpResourcePageController.ts)
- [`useNcpResourceRefresh.ts`](./src/pages/ncp-resources/hooks/useNcpResourceRefresh.ts)
- [`useNcpResourceQueryState.ts`](./src/pages/ncp-resources/hooks/useNcpResourceQueryState.ts)
- [`useNcpListViewState.ts`](./src/pages/ncp-resources/hooks/useNcpListViewState.ts)
- [`useNcpPageRouteState.ts`](./src/pages/ncp-resources/hooks/useNcpPageRouteState.ts)

동작 흐름:
- `AccountResourcesPage.tsx`가 `mode`, `regionCode`, `vpcNo`, `view` 같은 검색 파라미터를 읽습니다.
- `useNcpPageRouteState.ts`가 URL과 내부 상태를 동기화합니다.
- `useNcpResourcePageController.ts`가 실제 자원 조회 상태를 모읍니다.
- `NcpResourceHeader.tsx`, `NcpResourceToolbar.tsx`, `NcpResourceListSection.tsx`로 화면이 분리 렌더됩니다.
- 생성/상세/연결 모달은 `AccountResourceOverlays.tsx`를 통해 한 번에 관리됩니다.

수정할 때 먼저 볼 파일:
- 전체 흐름/분기: `AccountResourcesPage.tsx`
- URL 상태: `useNcpPageRouteState.ts`
- 조회 상태/새로고침: `useNcpResourcePageController.ts`, `useNcpResourceRefresh.ts`

### 5. NCP 자원별 리소스 정의
리소스 정의 진입:
- [`resources/index.ts`](./src/pages/ncp-resources/resources/index.ts)

각 파일이 담당하는 자원:
- [`vpcResource.ts`](./src/pages/ncp-resources/resources/vpcResource.ts): VPC 자원 목록 컬럼/표현
- [`subnetResource.ts`](./src/pages/ncp-resources/resources/subnetResource.ts): Subnet 자원 목록 컬럼/표현
- [`acgResource.ts`](./src/pages/ncp-resources/resources/acgResource.ts): ACG 자원 목록 컬럼/표현
- [`acgRuleResource.ts`](./src/pages/ncp-resources/resources/acgRuleResource.ts): ACG Rule 세부 규칙 목록 컬럼/표현
- [`naclResource.tsx`](./src/pages/ncp-resources/resources/naclResource.tsx): NACL 자원 목록 컬럼/표현
- [`natGatewayResource.tsx`](./src/pages/ncp-resources/resources/natGatewayResource.tsx): NAT Gateway 자원 목록 및 연결 액션 컬럼
- [`publicIpResource.ts`](./src/pages/ncp-resources/resources/publicIpResource.ts): Public IP 자원 목록 컬럼/표현
- [`serverResource.tsx`](./src/pages/ncp-resources/resources/serverResource.tsx): Server 자원 목록 컬럼/체크박스/상태/키 정보 표시
- [`storageResource.ts`](./src/pages/ncp-resources/resources/storageResource.ts): Block Storage 자원 목록 컬럼/연결 서버 표시
- [`nasResource.ts`](./src/pages/ncp-resources/resources/nasResource.ts): NAS 자원 목록 컬럼/접근 제어 관련 표시
- [`loadBalancerResource.ts`](./src/pages/ncp-resources/resources/loadBalancerResource.ts): Load Balancer 자원 목록 컬럼/리스너 정보 표시
- [`targetGroupResource.ts`](./src/pages/ncp-resources/resources/targetGroupResource.ts): Target Group 자원 목록 및 LB 연결 정보
- [`objectStorageResource.ts`](./src/pages/ncp-resources/resources/objectStorageResource.ts): Object Storage Bucket 목록
- [`certificateResource.ts`](./src/pages/ncp-resources/resources/certificateResource.ts): 인증서 목록
- [`cloudInsightResource.ts`](./src/pages/ncp-resources/resources/cloudInsightResource.ts): Cloud Insight 모니터링 결과 테이블
- [`nksResource.ts`](./src/pages/ncp-resources/resources/nksResource.ts): NKS 클러스터 목록
- [`subaccountResource.tsx`](./src/pages/ncp-resources/resources/subaccountResource.tsx): Sub Account 목록 및 정책/상태 표시
- [`cdbMysqlResource.ts`](./src/pages/ncp-resources/resources/cdbMysqlResource.ts): CDB for MySQL 목록
- [`cdbPostgresResource.ts`](./src/pages/ncp-resources/resources/cdbPostgresResource.ts): CDB for PostgreSQL 목록
- [`cdbCacheResource.ts`](./src/pages/ncp-resources/resources/cdbCacheResource.ts): Redis/Cache 목록
- [`cdbBackupResource.ts`](./src/pages/ncp-resources/resources/cdbBackupResource.ts): CDB Backup 목록
- [`cdbResourceUtils.ts`](./src/pages/ncp-resources/resources/cdbResourceUtils.ts): CDB 계열 공통 컬럼/텍스트/표현 유틸

동작 흐름:
- `resources/index.ts`가 현재 mode에 맞는 리소스 정의를 선택합니다.
- 각 `*Resource.ts(x)` 파일이 title, column, render, width 전략을 제공합니다.
- 최종적으로 `AccountResourcesPage.tsx`와 `NcpResourceListSection.tsx`에서 이 정의를 받아 테이블을 그립니다.

수정할 때 먼저 볼 파일:
- 특정 자원 컬럼/폭/표현: 해당 `*Resource.ts(x)`
- 공통 표 동작: `NcpResourceListSection.tsx`, `DataTable.tsx`

### 6. NCP 생성 / 업로드 / 보조 모달
주요 파일:
- 엑셀 기반 생성: [`ResourceImportModal.tsx`](./src/features/network/components/ResourceImportModal.tsx)
- 인증서 생성: [`CertificateCreateModal.tsx`](./src/features/network/components/CertificateCreateModal.tsx)
- Object Storage 생성: [`ObjectStorageCreateModal.tsx`](./src/features/network/components/ObjectStorageCreateModal.tsx)
- NAS 접근 제어: [`NasAccessControlModal.tsx`](./src/pages/account-resources/components/NasAccessControlModal.tsx)
- 스토리지 연결: [`NcpStorageAttachModal.tsx`](./src/pages/ncp-resources/components/NcpStorageAttachModal.tsx)
- 타겟 그룹 연결: [`TargetGroupConnectModal.tsx`](./src/pages/account-resources/components/TargetGroupConnectModal.tsx)
- 서브어카운트 생성: [`SubaccountCreateModal.tsx`](./src/pages/account-resources/components/SubaccountCreateModal.tsx)

관련 API:
- [`network/api/util.ts`](./src/features/network/api/util.ts)
- [`network/api/network.ts`](./src/features/network/api/network.ts)
- [`network/api/storage.ts`](./src/features/network/api/storage.ts)
- [`network/api/database.ts`](./src/features/network/api/database.ts)

동작 흐름:
- `Create Resource` 클릭 시 `AccountResourcesPage.tsx`에서 모달 open 상태를 켭니다.
- `ResourceImportModal.tsx`에서 샘플 다운로드, 업로드, 저장 파일 목록, 시트 조회, 미리보기, 생성 요청을 처리합니다.
- NAS/스토리지/타겟 그룹 같은 보조 작업은 개별 모달에서 별도 액션을 수행합니다.

상태 관리:
- 업로드 파일명, 시트, 미리보기 rows, 오류 상태를 모달 내부에서 관리합니다.

수정할 때 먼저 볼 파일:
- 업로드/시트 흐름: `ResourceImportModal.tsx`, `network/api/util.ts`
- 연결 액션: 각 모달 파일 + 대응 API 파일

### 7. NCP Cloud Insight
주요 파일:
- 툴바: [`CloudInsightToolbar.tsx`](./src/pages/account-resources/components/CloudInsightToolbar.tsx)
- 서버 선택 모달: [`NcpCloudInsightServerSelectModal.tsx`](./src/pages/ncp-resources/components/NcpCloudInsightServerSelectModal.tsx)
- 제어 훅: [`useCloudInsightControls.ts`](./src/pages/account-resources/hooks/useCloudInsightControls.ts)
- API: [`management.ts`](./src/features/network/api/management.ts)
- 쿼리: [`queries/management.ts`](./src/features/network/queries/management.ts)

동작 흐름:
- Cloud Insight 모드 진입
- `CloudInsightToolbar.tsx`에서 기간/시간/서버 선택
- `NcpCloudInsightServerSelectModal.tsx`로 다중 서버 선택
- `useCloudInsightControls.ts`가 조회/진행률/취소를 제어
- 결과는 `cloudInsightResource.ts` 정의를 통해 테이블로 표시

수정할 때 먼저 볼 파일:
- 조회 UX: `CloudInsightToolbar.tsx`, `useCloudInsightControls.ts`
- API payload/응답: `management.ts`, `queries/management.ts`

### 8. NCP 서버 관련 특수 기능
주요 파일:
- 서버 액션 훅: [`useNcpServerActions.ts`](./src/pages/ncp-resources/hooks/useNcpServerActions.ts)
- 서버 선택 상태: [`useNcpServerSelectionState.ts`](./src/pages/ncp-resources/hooks/useNcpServerSelectionState.ts)
- 접속정보 export: [`useNcpServerCredentialExport.ts`](./src/pages/ncp-resources/hooks/useNcpServerCredentialExport.ts)
- 로그인 키 관리: [`ServerLoginKeyManagerModal.tsx`](./src/pages/account-resources/components/ServerLoginKeyManagerModal.tsx)
- 서버 API: [`server.ts`](./src/features/network/api/server.ts)

동작 흐름:
- 서버 테이블 체크박스는 `useNcpServerSelectionState.ts`가 관리합니다.
- 시작/정지/재시작 같은 액션은 `useNcpServerActions.ts`가 처리합니다.
- 접속 정보 다운로드는 `useNcpServerCredentialExport.ts`에서 처리합니다.
- 키 다운로드는 `ServerLoginKeyManagerModal.tsx` → `server.ts`의 `key/list`, `key/download`로 이어집니다.

수정할 때 먼저 볼 파일:
- 체크박스/선택 상태: `useNcpServerSelectionState.ts`
- 서버 버튼 액션: `useNcpServerActions.ts`
- 키 다운로드: `ServerLoginKeyManagerModal.tsx`, `server.ts`

### 9. KT 자원조회 메인 페이지
주요 화면:
- [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx)

관련 구성:
- 대시보드: [`KtDashboard.tsx`](./src/pages/kt-resources/components/KtDashboard.tsx)
- 일반 테이블 섹션: [`KtResourceTableSection.tsx`](./src/pages/kt-resources/components/KtResourceTableSection.tsx)
- Monitoring 섹션: [`KtMonitoringSection.tsx`](./src/pages/kt-resources/components/KtMonitoringSection.tsx)
- Monitoring 서버 선택: [`KtMonitoringServerSelectModal.tsx`](./src/pages/kt-resources/components/KtMonitoringServerSelectModal.tsx)
- 상세 패널: [`KtLoadBalancerDetailPanel.tsx`](./src/pages/kt-resources/components/KtLoadBalancerDetailPanel.tsx)

핵심 훅:
- [`useKtMonitoringController.ts`](./src/pages/kt-resources/hooks/useKtMonitoringController.ts)

관련 API:
- [`kt-resources/api.ts`](./src/pages/kt-resources/api.ts)

동작 흐름:
- `KtResourcesPage.tsx`가 mode를 읽고 dashboard / list / monitoring을 분기합니다.
- 일반 모드는 `fetchKtResourceRaw()`로 raw 데이터를 가져온 뒤 `getKtResourceBundle()`로 변환합니다.
- 변환된 row와 `tableColumns.tsx` 정의를 `KtResourceTableSection.tsx`에 넘겨 렌더합니다.
- Monitoring 모드는 `useKtMonitoringController.ts`가 별도 제어합니다.

수정할 때 먼저 볼 파일:
- 전체 흐름: `KtResourcesPage.tsx`
- 테이블 UX: `KtResourceTableSection.tsx`
- 응답 매핑: `kt-resources/resources/index.ts`

### 10. KT 리소스 정의
주요 파일:
- 리소스 번들 진입: [`kt-resources/resources/index.ts`](./src/pages/kt-resources/resources/index.ts)
- 테이블 컬럼 정의: [`tableColumns.tsx`](./src/pages/kt-resources/resources/tableColumns.tsx)
- 타입: [`kt-resources/types.ts`](./src/pages/kt-resources/types.ts)

각 파일이 담당하는 자원:
- [`tierResource.ts`](./src/pages/kt-resources/resources/tierResource.ts): Tier 자원 목록 매핑
- [`serverResource.ts`](./src/pages/kt-resources/resources/serverResource.ts): Server 자원 목록 매핑
- [`publicIpResource.ts`](./src/pages/kt-resources/resources/publicIpResource.ts): Public IP 자원 목록 매핑
- [`loadBalancerResource.ts`](./src/pages/kt-resources/resources/loadBalancerResource.ts): Load Balancer 자원 목록 매핑
- [`volumeResource.ts`](./src/pages/kt-resources/resources/volumeResource.ts): Volume 자원 목록 매핑
- [`firewallResource.ts`](./src/pages/kt-resources/resources/firewallResource.ts): Firewall 자원 목록 매핑
- [`monitoringResource.ts`](./src/pages/kt-resources/resources/monitoringResource.ts): Monitoring 결과 row 매핑
- [`subnetResource.ts`](./src/pages/kt-resources/resources/subnetResource.ts): Subnet 관련 매핑 유틸
- [`targetGroupResource.ts`](./src/pages/kt-resources/resources/targetGroupResource.ts): Target Group 관련 매핑 유틸

동작 흐름:
- `fetchKtResourceRaw()`로 받아온 raw 응답을 각 `*Resource.ts`에서 row 형태로 바꿉니다.
- `tableColumns.tsx`가 실제 화면 컬럼/셀 표현을 정의합니다.
- `KtResourceTableSection.tsx`가 최종 렌더를 담당합니다.

수정할 때 먼저 볼 파일:
- 응답 매핑 수정: 각 `*Resource.ts`
- 컬럼/폭/셀 렌더 수정: `tableColumns.tsx`

### 11. KT 생성 모달
주요 파일:
- 공통 엑셀 생성 본체: [`KtExcelCreateModal.tsx`](./src/pages/kt-resources/components/KtExcelCreateModal.tsx)
- 서버 생성: [`KtServerCreateModal.tsx`](./src/pages/kt-resources/components/KtServerCreateModal.tsx)
- Tier 생성: [`KtTierCreateModal.tsx`](./src/pages/kt-resources/components/KtTierCreateModal.tsx)
- IP 생성: [`KtIpCreateModal.tsx`](./src/pages/kt-resources/components/KtIpCreateModal.tsx)
- LB 생성: [`KtLoadBalancerCreateModal.tsx`](./src/pages/kt-resources/components/KtLoadBalancerCreateModal.tsx)
- 볼륨 생성: [`KtVolumeCreateModal.tsx`](./src/pages/kt-resources/components/KtVolumeCreateModal.tsx)

동작 흐름:
- `KtResourcesPage.tsx`에서 `createModeOpen`으로 어떤 생성 모달을 열지 결정합니다.
- 대부분의 생성 폼은 `KtExcelCreateModal.tsx`를 공통 본체로 사용합니다.
- 자원별 파일은 컬럼/옵션/추가 입력 규칙을 주입하는 래퍼 역할을 합니다.

수정할 때 먼저 볼 파일:
- 공통 생성 UI: `KtExcelCreateModal.tsx`
- 서버 생성 옵션: `KtServerCreateModal.tsx`
- 리소스별 차이: 각 `Kt*CreateModal.tsx`

### 12. KT Monitoring
주요 파일:
- [`KtMonitoringSection.tsx`](./src/pages/kt-resources/components/KtMonitoringSection.tsx)
- [`KtMonitoringServerSelectModal.tsx`](./src/pages/kt-resources/components/KtMonitoringServerSelectModal.tsx)
- [`useKtMonitoringController.ts`](./src/pages/kt-resources/hooks/useKtMonitoringController.ts)
- [`monitoringResource.ts`](./src/pages/kt-resources/resources/monitoringResource.ts)

동작 흐름:
- Monitoring 모드 진입
- 서버 선택 모달에서 조회 대상 선택
- `useKtMonitoringController.ts`가 조회/진행률/취소/결과 조합을 관리
- `KtMonitoringSection.tsx`가 상단 제어 UI와 결과 테이블을 그립니다

수정할 때 먼저 볼 파일:
- 조회 흐름/상태: `useKtMonitoringController.ts`
- UI 표현: `KtMonitoringSection.tsx`

### 13. 방화벽 룰 조회
주요 화면:
- [`FirewallRulesPage.tsx`](./src/pages/FirewallRulesPage.tsx)

관련 훅 / 쿼리:
- [`firewall/queries.ts`](./src/features/firewall/queries.ts)
- [`firewall/types.ts`](./src/features/firewall/types.ts)
- [`useQueryState.ts`](./src/shared/hooks/useQueryState.ts)
- [`useDebounce.ts`](./src/shared/hooks/useDebounce.ts)

동작 흐름:
- 검색어를 URL과 동기화
- 디바운스된 값을 기준으로 쿼리 호출
- `DataTable.tsx`로 결과 렌더

수정할 때 먼저 볼 파일:
- URL 상태/검색: `FirewallRulesPage.tsx`
- 쿼리 파라미터/응답: `firewall/queries.ts`

## 파일 업로드 / 저장 파일 / 시트 조회
관련 API:
- NCP util: [`network/api/util.ts`](./src/features/network/api/util.ts)
- KT util: [`kt-resources/api.ts`](./src/pages/kt-resources/api.ts)
- 공통 fallback: [`network/api/_shared.ts`](./src/features/network/api/_shared.ts)

동작 흐름:
- 사용자가 파일을 선택
- 업로드 API 호출
- 저장 파일 목록 갱신
- 시트 목록 조회
- 선택한 시트로 미리보기/생성 진행

수정할 때 먼저 볼 파일:
- NCP 업로드: `ResourceImportModal.tsx`, `network/api/util.ts`
- KT 업로드: `KtExcelCreateModal.tsx`, `kt-resources/api.ts`
- 공통 헤더/경로: `network/api/_shared.ts`

## 스타일 기준
주요 스타일 파일:
- 리소스 페이지 공통 스타일: [`AccountResourcesPage.css`](./src/pages/AccountResourcesPage.css)
- 로그인 페이지: [`LoginPage.css`](./src/pages/LoginPage.css)
- 대시보드 페이지: [`DashboardPage.css`](./src/pages/DashboardPage.css)
- 공통 셀렉트: [`CustomSelect.css`](./src/shared/components/ui/CustomSelect.css)
- 테이블: [`table.css`](./src/shared/components/table/table.css)

## 자주 수정하는 파일
- 라우트 시작점: [`router.tsx`](./src/app/router.tsx)
- 전역 헤더/세션: [`client.ts`](./src/shared/api/client.ts), [`storage.ts`](./src/shared/lib/storage.ts)
- 계정 선택/저장: [`accounts/api.ts`](./src/features/accounts/api.ts), [`accountStorage.ts`](./src/features/accounts/accountStorage.ts)
- NCP 메인: [`AccountResourcesPage.tsx`](./src/pages/AccountResourcesPage.tsx)
- KT 메인: [`KtResourcesPage.tsx`](./src/pages/KtResourcesPage.tsx)
- 공통 셀렉트: [`CustomSelect.tsx`](./src/shared/components/ui/CustomSelect.tsx)
- 공통 테이블: [`DataTable.tsx`](./src/shared/components/table/DataTable.tsx)

## 문서 운영 기준
- 이 문서는 "기능 찾기용 인덱스"가 목적입니다.
- 새 기능을 추가하면 최소한 아래 3가지는 함께 갱신하는 것을 권장합니다.
  1. 라우트 또는 진입 페이지
  2. 관련 API / 훅 / 컴포넌트
  3. 이 README의 해당 기능 섹션
 
