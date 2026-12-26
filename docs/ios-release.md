# 월세각 아이폰 앱 준비

`ios/`의 SwiftUI 네이티브 앱입니다. 앱 ID는 안드로이드와 같은 `com.wolsegak.app`, iOS 17 이상.
사이트를 감싼 예전 틀(`mobile/`, Capacitor)은 심사 가이드라인 4.2 위험이 있어 쓰지 않습니다.

## 만들기
- 프로젝트 파일은 저장소에 없습니다. `brew install xcodegen` 후 `cd ios && xcodegen generate` → `Wolsegak.xcodeproj` 열기.
- Actions 「아이폰 앱(네이티브) 빌드·테스트」가 시뮬레이터 빌드, 테스트, 화면 캡처를 합니다.
- 데이터는 앱에 넣지 않고 `https://www.wolsegak.com/data/`에서 읽습니다. 이 파일들의 형식을 바꾸면 앱도 고쳐야 합니다.
- 판정식은 `ios/Wolsegak/Core/Judge.swift`. 사이트 `run()`을 고치면 `node scripts/ios-fixtures.mjs`로 정답을 다시 만들고 테스트를 통과시킵니다.

## 애플 등록 (직접)
1. Apple Developer Program: **개인**으로 등록. 개인사업자는 개인 유형만 가능하고 판매자 이름은 실명입니다. 조직 등록은 법인 + D-U-N-S가 있어야 합니다.
2. App Store Connect 「대한민국 법률」 정보: 이메일·전화번호 인증.
3. 앱 등록(번들 ID `com.wolsegak.app`), 이후 App Store Connect API 키 → GitHub 시크릿 → TestFlight.

## 심사 전에 할 것
- 로그인을 넣을 때: 카카오 로그인과 함께 Apple 로그인 등 요건(가이드라인 4.8), 앱 안 회원 탈퇴(5.1.1)를 확인.
- 이웃(리뷰·방 넘겨요)을 넣을 때: 신고, 차단, 문구 거르기(1.2)를 갖춘다.
- 개인정보처리방침 주소 https://www.wolsegak.com/privacy/ , 앱 개인정보 설문, 스크린샷.
