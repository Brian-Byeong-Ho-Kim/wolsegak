# 월세각 안드로이드 앱 출시 순서

앱은 웹사이트(www.wolsegak.com)를 구글 플레이용 앱(TWA)으로 감싼 것입니다. 사이트를 고치면 앱도 바로 바뀝니다.
앱 ID는 `com.wolsegak.app` 입니다. 스토어에 올린 뒤에는 바꿀 수 없습니다.

## 1. 구글 플레이 개발자 계정
- play.google.com/console 에서 가입(25달러, 1회). 본인 확인에 며칠 걸릴 수 있습니다.
- 개인 계정이 2023년 11월 이후 만들어졌다면 정식 출시 전 비공개 테스트(12명 이상, 14일)가 필요할 수 있습니다. 조건은 콘솔에서 확인하세요.
- 개인 개발자(김병호)로 등록합니다. 개인 계정도 스토어에 이름·연락처가 공개될 수 있습니다.

## 2. 업로드 키 만들기 (내 컴퓨터, 한 번만)
```
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 upload.jks
```
`upload.jks`와 비밀번호는 따로 안전하게 보관하세요(분실하면 업데이트가 어려워집니다). 레포에 올리지 마세요.

## 3. GitHub 시크릿 2개 (Settings → Secrets and variables → Actions)
- `ANDROID_KEYSTORE_BASE64` : 위 base64 출력값
- `ANDROID_KEYSTORE_PASSWORD` : 키스토어 비밀번호 (키 별칭은 `upload`, 키 비밀번호는 같은 값)

## 4. 빌드
Actions → 「안드로이드 앱 빌드」 → Run workflow. 끝나면 Artifacts에서
- `wolsegak-debug-apk` : 폰에 직접 설치해 보는 시험용(주소창이 보일 수 있음)
- `wolsegak-release-aab` : 플레이 콘솔에 올리는 파일(시크릿이 있을 때만)

## 5. 주소창 없이 열리게 하기 (Digital Asset Links)
플레이 콘솔 → 앱 무결성/앱 서명에서 「앱 서명 키 인증서」 SHA-256 지문을 복사해
`public/.well-known/assetlinks.json` 의 `sha256_cert_fingerprints` 에 넣고 배포하세요.
업로드 키 지문은 이미 들어 있습니다(플레이 서명 키 지문만 추가하면 됩니다).
확인: https://www.wolsegak.com/.well-known/assetlinks.json 이 열려야 합니다.

## 6. 스토어 등록
문구·준비물은 `docs/play-store-listing.md` 참고.
