# AgentLens 프로젝트 완성도 분석 보고서

> 분석 일시: 2026-03-17
> 분석 도구: Architect Agent (Opus)
> 프로젝트 상태: v0.1.0 (초기 릴리스)

## 개요

AgentLens는 잘 구조화된 TypeScript 프로젝트로, 핵심 평가 파이프라인(evaluators, runners)은 견고한 설계와 포괄적인 테스트를 갖추고 있습니다. 그러나 CLI, 리포터, 프로바이더, CI/CD 등 외부 인터페이스 계층에서 여러 개선 사항이 발견되었습니다. 현재 프로덕션 준비도는 약 **70%** 수준입니다.

---

## 1. 코드 품질 이슈

### BUG-1: ESM 모듈에서 `require()` 사용 (CRITICAL)
- **위치**: `src/cli/index.ts:68`
- **문제**: `"type": "module"` 프로젝트에서 `require()` 호출 → `ReferenceError` 발생
- **수정**: `await import(resolved)`로 교체

### BUG-2: CLI가 실패 시에도 항상 exit 0 반환 (HIGH)
- **위치**: `src/cli/index.ts:231`
- **문제**: 시나리오 실패 여부와 무관하게 `process.exit(0)` 호출 → CI/CD 통합 불가
- **수정**: `summary.failed > 0`일 때 `process.exit(1)` 반환

### BUG-3: Markdown 리포터 threshold 하드코딩 (MEDIUM)
- **위치**: `src/reporters/markdown.ts:98`
- **문제**: `threshold = 0.7` 고정값 사용, 사용자 설정값 무시
- **수정**: `createMarkdownReporter(threshold?)` 파라미터 추가

### ISSUE-4: `sleep` 유틸리티 3곳 중복 (LOW)
- **위치**: `src/providers/anthropic.ts:52`, `src/providers/openai.ts:64`, `src/runners/reliability.ts:11`
- **수정**: `src/core/utils.ts`로 추출

### ISSUE-5: 미사용 `zod` 의존성 (LOW)
- **위치**: `package.json:44`
- **문제**: 어떤 소스 파일에서도 import하지 않음 (~57KB 불필요 포함)
- **수정**: dependencies에서 제거

### ISSUE-6: CLI `--format` 옵션 미검증 (MEDIUM)
- **위치**: `src/cli/index.ts:202`
- **문제**: `as ReportFormat` 타입 단언으로 잘못된 값 무검증 통과
- **수정**: Commander의 `choices()` 옵션 사용

---

## 2. 아키텍처 개선사항

### ARCH-1: `AgentLensConfig`의 dead config 필드 (MEDIUM)
- **위치**: `src/types.ts:251-252`
- **문제**: `retries`, `retryDelay` 필드가 정의되어 있으나 어디서도 사용되지 않음
- **수정**: 필드 제거 또는 프로바이더 생성 시 전달

### ARCH-2: Selection 평가기의 엄격한 위치 기반 비교 (MEDIUM)
- **문제**: 도구 호출 순서가 다르면 모두 정확한 도구를 선택했더라도 점수 저하
- **제안**: 순서 무관 매칭 옵션 추가 또는 문서화

### ARCH-3: 프로바이더 호출 타임아웃/취소 미지원 (LOW)
- **문제**: 응답 없는 LLM API 호출 시 무한 대기
- **수정**: `AbortController` 지원 추가

### ARCH-4: Suite 기본 도구 병합 시 의미론적 모호성 (LOW)
- **문제**: `tools: []`이 "기본값 사용"과 "도구 없음" 중 구분 불가
- **수정**: `undefined` vs `[]` 구분 또는 `useDefaultTools` 플래그 추가

---

## 3. 테스트 공백

### TEST-1: 리포터 테스트 부재 (HIGH)
- **범위**: `console.ts`, `json.ts`, `markdown.ts` 전체 미테스트
- **위험**: ANSI 코드 출력, 마크다운 포맷팅, JSON 직렬화 오류 미탐지

### TEST-2: 프로바이더 테스트 부재 (HIGH)
- **범위**: Anthropic, OpenAI 프로바이더의 도구 포맷 변환, 응답 파싱, 재시도 로직 미테스트
- **위험**: SDK 업데이트 시 호환성 깨짐 미탐지

### TEST-3: CLI 테스트 부재 (MEDIUM)
- **범위**: CLI 검증 로직, 시나리오 로딩, 명령어 분기 미테스트

### TEST-4: `evaluateToolCalls` 가중치 정규화 엣지케이스 미테스트 (LOW)
- **문제**: 모든 가중치가 0일 때 동작 미확인

### TEST-5: 병렬 신뢰성 러너 동시성 동작 미테스트 (LOW)

---

## 4. 기능 완성도

### FEAT-1: 태그 기반 시나리오 필터링 미구현 (MEDIUM)
- **문제**: `Scenario.tags` 타입이 존재하지만 필터링 메커니즘 없음
- **수정**: CLI `--tags` 플래그 및 API 필터 추가

### FEAT-2: CLI `--suite` 필터 미구현 (LOW)
### FEAT-3: 실행 중 진행 상황 표시 없음 (LOW)
### FEAT-4: HTML 리포터 미구현 (LOW)
### FEAT-5: 설정 파일 지원 없음 (LOW)

---

## 5. 문서 공백

### DOC-1: README의 `lens.report()` 예제 오류 (MEDIUM)
- **위치**: `README.md:111`
- **문제**: `summary: {}` 전달 시 타입 오류 발생

### DOC-2: README 시나리오 설명 불일치 (LOW)
- **문제**: edge-cases 설명이 실제 코드와 불일치

### DOC-3: 공개 API JSDoc 부재 (LOW)
### DOC-4: CHANGELOG 없음 (LOW)

---

## 6. 보안 및 견고성

### SEC-1: API 키 빈 문자열 검증 없음 (LOW)
### SEC-2: CLI 시나리오 파일 로딩 보안 경고 없음 (LOW)
### SEC-3: 병렬 러너 Rate limiting 없음 (MEDIUM)

---

## 7. CI/CD & DevOps

### DEVOPS-1: GitHub Actions 워크플로우 없음 (HIGH)
- **수정**: test + type-check + build 워크플로우 추가

### DEVOPS-2: ESLint/Prettier 설정 없음 (MEDIUM)
### DEVOPS-3: Pre-commit 훅 없음 (LOW)

### DEVOPS-4: npm 퍼블리시 준비 미완 (MEDIUM)
- **문제**: `author`, `repository`, `homepage`, `bugs` 필드 비어있음

---

## 8. 개발자 경험

### DX-1: 예제 프로젝트 없음 (MEDIUM)
### DX-2: `test:coverage` 스크립트 없음 (LOW)
### DX-3: verbose/debug 모드 미구현 (LOW)

---

## 수정 우선순위 로드맵

| 우선순위 | ID | 심각도 | 카테고리 | 설명 | 노력 | 영향 |
|---------|-----|--------|---------|------|------|------|
| 1 | BUG-1 | CRITICAL | bug | CLI ESM `require()` → `import()` 교체 | Low | Critical |
| 2 | BUG-2 | HIGH | bug | 테스트 실패 시 non-zero exit code | Low | High |
| 3 | BUG-3 | MEDIUM | bug | Markdown 리포터 threshold 파라미터화 | Low | Medium |
| 4 | DEVOPS-1 | HIGH | devops | GitHub Actions CI 워크플로우 추가 | Low | High |
| 5 | TEST-1 | HIGH | test | 리포터 유닛 테스트 추가 | Medium | High |
| 6 | TEST-2 | HIGH | test | 프로바이더 유닛 테스트 추가 | Medium | High |
| 7 | ISSUE-5 | LOW | improvement | 미사용 zod 의존성 제거 | Low | Low |
| 8 | ISSUE-6 | MEDIUM | bug | CLI `--format` 검증 추가 | Low | Medium |
| 9 | ARCH-1 | MEDIUM | improvement | dead config 필드 정리 | Low | Low |
| 10 | FEAT-1 | MEDIUM | feature | 태그 기반 시나리오 필터링 | Medium | Medium |
| 11 | DEVOPS-2 | MEDIUM | devops | ESLint + Prettier 설정 | Medium | Medium |
| 12 | DEVOPS-4 | MEDIUM | devops | package.json 메타데이터 완성 | Low | Medium |
| 13 | DOC-1 | MEDIUM | docs | README 예제 수정 | Low | Medium |
| 14 | DOC-2 | LOW | docs | README 시나리오 설명 정정 | Low | Low |
| 15 | ISSUE-4 | LOW | improvement | sleep 유틸리티 중복 제거 | Low | Low |
| 16 | DX-1 | MEDIUM | feature | 예제 디렉토리 추가 | Medium | Medium |
| 17 | TEST-3 | MEDIUM | test | CLI 통합 테스트 | High | Medium |
| 18 | ARCH-3 | LOW | feature | 타임아웃/AbortController 지원 | Medium | Low |

---

## 결론

핵심 평가 엔진은 우수하나, CLI 크리티컬 버그 수정과 CI/CD 인프라 구축이 즉시 필요합니다. 우선순위 1-12까지의 이슈를 수정하면 프로덕션 준비도를 **90%** 이상으로 올릴 수 있습니다.
