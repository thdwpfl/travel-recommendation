# 공정성 기반 개인 맞춤형 관광지 추천 시스템

[관광지 추천 사이트 열기](https://thdwpfl.github.io/travel-recommendation/)

KAIST AI-DEP 연구의 관광지 추천 시제품입니다. 좋아했던 장소를 한 곳 이상 고르면 기본 모델과 공정성 손실을 추가한 모델의 추천 순위를 비교할 수 있습니다. 경주, 부산, 속초 사진을 누르면 각 지역의 예시 두 곳을 입력해 바로 비교합니다.

## 추천과 평가

두 모델 모두 MultVAE를 바탕으로 하며 조정 모델은 학습 손실에 DEE 항을 추가했습니다. 각 모델을 다섯 번 학습한 결과로 추천 점수를 계산해 평균하고, 입력한 장소를 제외한 상위 10곳을 표시합니다. 추천은 브라우저에서 계산하며 선택한 장소를 저장하거나 서버로 보내지 않습니다.

[실험 결과](https://thdwpfl.github.io/travel-recommendation/#evaluation)에서 입력한 장소 수에 따른 추천 성능과 집단별 편중을 확인할 수 있습니다. 주요 검증 조건에서 DEE가 감소했으나 사전에 정한 통계 기준은 충족하지 못했습니다. 개인의 추천 순위 변화만으로 집단별 편중이 개선됐는지 판단할 수 없습니다.

## 자료

학습에는 [AI Hub 국내 여행로그 데이터 동부권(2023)](https://www.aihub.or.kr/aihubdata/data/view.do?dataSetSn=71778)을 사용했습니다. 이 저장소에는 시연에 필요한 장소명과 유형, 모델 가중치, 집계 결과만 담았으며 개인별 여행 기록과 원본 자료는 포함하지 않았습니다.

지역별 예시 사진은 Wikimedia Commons에서 가져왔습니다. 각 사진에는 원저작자의 이용 조건이 적용됩니다.

- [경주 첨성대](https://commons.wikimedia.org/wiki/File:Cheomseongdae_Observatory_under_blue_sky_in_Gyeongju_South_Korea.jpg) · Basile Morin · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [부산 광안리와 광안대교](https://commons.wikimedia.org/wiki/File:Gwangalli_Beach_and_Gwangan_Bridge_Busan.jpg) · Masterhatch · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [설악산 울산바위](https://commons.wikimedia.org/wiki/File:Ulsanbawi%28rock%29_울산바위.jpg) · Tom Page · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)

## 로컬 실행

저장소 폴더에서 다음 명령을 실행한 뒤 [로컬 페이지](http://127.0.0.1:8766/)를 엽니다. 별도의 빌드나 패키지 설치는 필요하지 않습니다.

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```
