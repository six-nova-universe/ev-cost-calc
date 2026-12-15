# 전기차 전비·충전비 계산기 (ev-cost-calc)

계기판 두 개(출발·도착)와 충전 금액만 넣으면 **전비(km/kWh)·충전 단가(원/kWh)·1km당 실제 비용·내연기관 대비 절감액·연간 예상 절감액**이 바로 나오는 정적 웹 도구입니다.
빌드 없이 HTML/CSS/JS만으로 동작하며 GitHub Pages에 그대로 올릴 수 있습니다.

- 배포 주소: <https://six-nova-universe.github.io/ev-cost-calc/>
- 모바일 미리보기(QA): `/qa/mobile.html` → 390×844 프레임에 index.html을 띄웁니다
- 외부 라이브러리·폰트 CDN·추적 스크립트 없음. 입력값은 저장하거나 전송하지 않습니다.

## 구조

```
index.html            화면 (SEO 메타·OG·JSON-LD FAQ 포함)
css/styles.css        스타일 (색·간격은 :root 토큰에서)
js/calc.js            계산 로직만 (window.EVCalc / Node module.exports)
js/app.js             화면 이벤트·렌더, CONFIG
assets/               og-image.png, favicon.svg
tools/make_og.py      og-image.png 재생성 (Pillow + Pretendard)
qa/mobile.html        모바일 폭 미리보기 (noindex)
robots.txt, sitemap.xml
```

## 설정 (`js/app.js` 맨 위 CONFIG)

| 키 | 하는 일 |
|---|---|
| `KMONG_URL` | 크몽 상품 승인 후 주소를 넣으면 CTA 버튼이 상품 페이지로 바뀝니다. 비어 있으면 `KMONG_URL_PENDING`(블로그 안내)으로 연결됩니다. |
| `KMONG_URL_PENDING` | 상품 준비 중일 때 CTA가 향할 주소 |
| `BLOG_URL` | 보조 링크 |
| `REPO_URL` | 저장소 주소 |
| `PRODUCT_PRICE` | `'오픈 특가 6,900원'`처럼 넣으면 CTA 아래 가격 문구가 나옵니다. 비우면 숨김 |

광고·제휴 배너 자리는 `index.html`의 `.ad-slot[data-slot]` 3곳입니다(결과 하단 `result-bottom`, 충전 습관 아래 `habit-bottom`, FAQ 위 `faq-top`).
비어 있거나 `hidden`이면 화면에 나오지 않으므로, `<ins class="adsbygoogle">`나 제휴 링크를 넣고 `hidden`을 지우면 바로 표시됩니다.

## 계산식

| 항목 | 식 |
|---|---|
| 주행거리 | 도착 계기판 − 출발 계기판 |
| 충전 단가 | 충전 금액 ÷ 충전량 |
| 전비 | 주행거리 ÷ 충전량 |
| 1km당 전기 비용 | 총 충전비 ÷ 주행거리 |
| 1km당 유류비 | 유가 ÷ 연비 |
| 절감액 | (1km당 유류비 − 1km당 전기 비용) × 주행거리 |
| 절감률 | 절감액 ÷ 같은 거리 유류비 × 100 |
| 연간 절감액 | (1km당 유류비 − 1km당 전기 비용) × 15,000 또는 20,000 |
| 습관별 월 충전비 | (월 주행거리 ÷ 전비) × 해당 단가 |

표시는 원 단위·전비 소수 둘째 자리에서 반올림합니다. 계산은 반올림 전 값으로 하고 표시할 때만 반올림하므로 화면 숫자 사이가 어긋나지 않습니다.

## 검증

`9,400km` · `충전비 449,400원`(1,773kWh) · `휘발유 12km/L · 1,690원/L` 기준으로 다음이 나와야 합니다.

- 전비 5.30km/kWh, 충전 단가 253원/kWh
- 전기차 48원/km vs 휘발유 141원/km
- 절감액 874,433원, 절감률 66%
- 연 15,000km 1,395,372원 · 연 20,000km 1,860,496원

브라우저 콘솔에서 `EVCalc.compute({distanceKm: 9400, energyKwh: 1773, chargeAmount: 449400, fuelEfficiency: 12, fuelPrice: 1690})` 로 같은 값을 확인할 수 있습니다.

## 로컬에서 보기

```bash
python3 -m http.server 8000   # 이 폴더에서 실행 후 http://localhost:8000
```

파일을 직접 열어도(`file://`) 동작하지만, 미리보기 iframe 때문에 간단한 서버를 권합니다.

## 배포

GitHub Pages(`main` 브랜치 루트)로 배포합니다. 파일을 고치고 `git push` 하면 1분 안에 반영됩니다.

**CSS·JS를 고쳤을 때는 `index.html`의 `?v=` 숫자를 하나 올려 주세요**(현재 `?v=5`). GitHub Pages가 10분 캐시(`max-age=600`)를 보내서, 버전을 올리지 않으면 방문자의 브라우저가 예전 파일을 계속 씁니다.

`assets/og-image.png`를 다시 만들려면 `python3 tools/make_og.py` (Pillow, `../ev-car-log/fonts`의 Pretendard 필요).
