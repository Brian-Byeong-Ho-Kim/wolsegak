# 월세각 아이폰 앱 준비

Capacitor로 만든 아이폰 앱 틀입니다 (`mobile/`). 앱 ID는 안드로이드와 같은 `com.wolsegak.app`, 사이트(www.wolsegak.com)를 앱 안에서 보여줍니다.
지금은 서명 없이 시뮬레이터용 빌드만 확인합니다 (Actions → 「아이폰 앱 빌드 확인」).

## 필요한 것 (직접)
1. Apple Developer Program 가입: developer.apple.com, 연 99달러. 개인사업자는 개인 또는 사업자(D-U-N-S 필요) 중 선택.
2. App Store Connect에서 앱 등록(번들 ID `com.wolsegak.app`).
3. 인증서·프로비저닝 프로파일과 App Store Connect API 키 → GitHub 시크릿으로 넣으면 TestFlight 업로드 워크플로를 만들 수 있습니다.

## 심사 대비 (중요)
애플은 사이트를 그대로 감싼 앱을 반려할 수 있습니다(가이드라인 4.2). 출시 전에 앱다운 기능을 넣어야 합니다.
- 푸시 알림: 저장한 공고 마감 알림을 메일과 별개로 푸시로 (`@capacitor/push-notifications` 설치됨, 서버 쪽 APNs 연동과 Xcode의 Push 권한 추가 필요)
- 공유 시트(`@capacitor/share` 설치됨), 네이티브 하단 탭 등
- 계정 삭제는 마이페이지 회원 탈퇴로 이미 있음 (애플 필수 요건 충족)
- 카카오 로그인만 있으면 애플 로그인 요구 가능성은 낮지만(자체 이메일 로그인 병행), 심사 메모에 명시
- 개인정보처리방침 주소: https://www.wolsegak.com/privacy/ , 앱 개인정보 항목(이메일, 카카오 식별자) 설문 작성
- 스크린샷: 6.9인치·6.5인치 아이폰 필수
