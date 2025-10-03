// 전역 변수
let priceChart, volumeChart, changeRateChart;
let currentData = [];

// 페이지 로드 시 오늘 날짜 설정
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('endDate').value = today;
});

// 조회 버튼 클릭 이벤트
document.getElementById('searchBtn').addEventListener('click', fetchData);

// 데이터 조회 함수
async function fetchData() {
    const market = document.getElementById('market').value;
    const endDate = document.getElementById('endDate').value;
    const period = document.getElementById('period').value;

    if (!endDate) {
        alert('기준일을 선택해주세요.');
        return;
    }

    // 로딩 표시
    document.getElementById('loading').style.display = 'flex';
    document.getElementById('content').style.display = 'none';

    try {
        const url = `https://api.upbit.com/v1/candles/days`;
        const params = new URLSearchParams({
            market: market,
            count: period,
            to: `${endDate} 00:00:00`
        });

        const response = await fetch(`${url}?${params}`, {
            headers: {
                'accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('API 요청 실패');
        }

        const data = await response.json();
        currentData = data.reverse(); // 시간순 정렬

        // 데이터 표시
        displayData(currentData);

    } catch (error) {
        console.error('Error:', error);
        alert('데이터를 불러오는 중 오류가 발생했습니다.');
    } finally {
        document.getElementById('loading').style.display = 'none';
    }
}

// 데이터 표시 함수
function displayData(data) {
    if (!data || data.length === 0) {
        alert('데이터가 없습니다.');
        return;
    }

    // 통계 계산 및 표시
    calculateAndDisplayStats(data);

    // 차트 생성
    createCharts(data);

    // 추가 분석 표시
    displayAnalysis(data);

    // 컨텐츠 표시
    document.getElementById('content').style.display = 'block';
}

// 통계 계산 및 표시
function calculateAndDisplayStats(data) {
    const latestData = data[data.length - 1];
    const firstData = data[0];

    // 현재가
    const currentPrice = latestData.trade_price;
    document.getElementById('currentPrice').textContent = formatPrice(currentPrice);

    // 가격 변화
    const priceChange = latestData.change_price;
    const changeRate = (latestData.change_rate * 100).toFixed(2);
    const changeElement = document.getElementById('priceChange');
    const changeText = `${priceChange > 0 ? '+' : ''}${formatPrice(priceChange)} (${changeRate}%)`;
    changeElement.textContent = changeText;
    changeElement.className = `stat-change ${priceChange > 0 ? 'positive' : 'negative'}`;

    // 최고가
    const highPriceData = data.reduce((max, d) => d.high_price > max.high_price ? d : max);
    document.getElementById('highPrice').textContent = formatPrice(highPriceData.high_price);
    document.getElementById('highDate').textContent = formatDate(highPriceData.candle_date_time_kst);

    // 최저가
    const lowPriceData = data.reduce((min, d) => d.low_price < min.low_price ? d : min);
    document.getElementById('lowPrice').textContent = formatPrice(lowPriceData.low_price);
    document.getElementById('lowDate').textContent = formatDate(lowPriceData.candle_date_time_kst);

    // 평균 거래량
    const avgVolume = data.reduce((sum, d) => sum + d.candle_acc_trade_volume, 0) / data.length;
    document.getElementById('avgVolume').textContent = avgVolume.toFixed(2);

    // 총 변동률
    const totalChangeRate = ((currentPrice - firstData.trade_price) / firstData.trade_price * 100).toFixed(2);
    const totalChangeElement = document.getElementById('totalChangeRate');
    totalChangeElement.textContent = `${totalChangeRate > 0 ? '+' : ''}${totalChangeRate}%`;
    totalChangeElement.style.color = totalChangeRate > 0 ? '#28a745' : '#dc3545';

    // 변동성 (표준편차)
    const prices = data.map(d => d.trade_price);
    const mean = prices.reduce((a, b) => a + b) / prices.length;
    const variance = prices.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    const volatility = (stdDev / mean * 100).toFixed(2);
    document.getElementById('volatility').textContent = `${volatility}%`;
}

// 차트 생성
function createCharts(data) {
    const labels = data.map(d => formatDate(d.candle_date_time_kst));

    // 기존 차트 제거
    if (priceChart) priceChart.destroy();
    if (volumeChart) volumeChart.destroy();
    if (changeRateChart) changeRateChart.destroy();

    // 가격 차트
    const priceCtx = document.getElementById('priceChart').getContext('2d');
    priceChart = new Chart(priceCtx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: '종가',
                    data: data.map(d => d.trade_price),
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                },
                {
                    label: '고가',
                    data: data.map(d => d.high_price),
                    borderColor: '#28a745',
                    backgroundColor: 'transparent',
                    borderWidth: 1,
                    borderDash: [5, 5],
                    fill: false,
                    tension: 0.4
                },
                {
                    label: '저가',
                    data: data.map(d => d.low_price),
                    borderColor: '#dc3545',
                    backgroundColor: 'transparent',
                    borderWidth: 1,
                    borderDash: [5, 5],
                    fill: false,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatPrice(context.parsed.y);
                        }
                    }
                }
            },
            scales: {
                y: {
                    ticks: {
                        callback: function(value) {
                            return formatPrice(value);
                        }
                    }
                }
            }
        }
    });

    // 거래량 차트
    const volumeCtx = document.getElementById('volumeChart').getContext('2d');
    volumeChart = new Chart(volumeCtx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '거래량 (BTC)',
                data: data.map(d => d.candle_acc_trade_volume),
                backgroundColor: data.map(d =>
                    d.change_price > 0 ? 'rgba(40, 167, 69, 0.7)' : 'rgba(220, 53, 69, 0.7)'
                ),
                borderColor: data.map(d =>
                    d.change_price > 0 ? '#28a745' : '#dc3545'
                ),
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return '거래량: ' + context.parsed.y.toFixed(2) + ' BTC';
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value.toFixed(0);
                        }
                    }
                }
            }
        }
    });

    // 변동률 차트
    const changeRateCtx = document.getElementById('changeRateChart').getContext('2d');
    changeRateChart = new Chart(changeRateCtx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '일별 변동률 (%)',
                data: data.map(d => (d.change_rate * 100).toFixed(2)),
                backgroundColor: data.map(d =>
                    d.change_rate > 0 ? 'rgba(40, 167, 69, 0.7)' : 'rgba(220, 53, 69, 0.7)'
                ),
                borderColor: data.map(d =>
                    d.change_rate > 0 ? '#28a745' : '#dc3545'
                ),
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return '변동률: ' + context.parsed.y + '%';
                        }
                    }
                }
            },
            scales: {
                y: {
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });

    // 차트 높이 설정
    document.getElementById('priceChart').style.height = '400px';
    document.getElementById('volumeChart').style.height = '300px';
    document.getElementById('changeRateChart').style.height = '300px';
}

// 추가 분석 표시
function displayAnalysis(data) {
    // 이동평균선 계산
    const ma7 = calculateMA(data, 7);
    const ma20 = calculateMA(data, 20);
    const ma50 = calculateMA(data, 50);

    document.getElementById('ma7').textContent = formatPrice(ma7);
    document.getElementById('ma20').textContent = formatPrice(ma20);
    document.getElementById('ma50').textContent = formatPrice(ma50);

    // 이동평균선 분석
    const currentPrice = data[data.length - 1].trade_price;
    let maAnalysis = '';
    if (currentPrice > ma7 && ma7 > ma20 && ma20 > ma50) {
        maAnalysis = '정배열 상태로 강한 상승 추세입니다.';
    } else if (currentPrice < ma7 && ma7 < ma20 && ma20 < ma50) {
        maAnalysis = '역배열 상태로 강한 하락 추세입니다.';
    } else if (currentPrice > ma20) {
        maAnalysis = '단기 이동평균선 위에 있어 상승 추세로 보입니다.';
    } else {
        maAnalysis = '이동평균선이 혼재되어 있어 추세가 불분명합니다.';
    }
    document.getElementById('maAnalysis').textContent = maAnalysis;

    // 추세 분석
    const upDays = data.filter(d => d.change_price > 0).length;
    const downDays = data.filter(d => d.change_price < 0).length;
    document.getElementById('upDays').textContent = `${upDays}일`;
    document.getElementById('downDays').textContent = `${downDays}일`;

    const recentTrend = data.slice(-5).map(d => d.change_price);
    const trendUp = recentTrend.filter(c => c > 0).length;
    const trendText = trendUp >= 3 ? '상승 추세' : trendUp <= 2 ? '하락 추세' : '보합';
    document.getElementById('trend').textContent = trendText;

    let trendAnalysis = `최근 5일 중 ${trendUp}일 상승했으며, `;
    if (upDays > downDays) {
        trendAnalysis += `전체 기간에서는 상승일이 ${upDays - downDays}일 더 많습니다.`;
    } else {
        trendAnalysis += `전체 기간에서는 하락일이 ${downDays - upDays}일 더 많습니다.`;
    }
    document.getElementById('trendAnalysis').textContent = trendAnalysis;

    // 거래량 분석
    const volumes = data.map(d => d.candle_acc_trade_volume);
    const maxVolume = Math.max(...volumes);
    const avgVolume = volumes.reduce((a, b) => a + b) / volumes.length;
    const latestVolume = data[data.length - 1].candle_acc_trade_volume;
    const volumeRatio = ((latestVolume / avgVolume - 1) * 100).toFixed(2);

    document.getElementById('maxVolume').textContent = maxVolume.toFixed(2) + ' BTC';
    document.getElementById('volumeRatio').textContent = `${volumeRatio > 0 ? '+' : ''}${volumeRatio}%`;

    let volumeAnalysis = '';
    if (latestVolume > avgVolume * 1.5) {
        volumeAnalysis = '최근 거래량이 평균보다 매우 높아 시장 관심이 높습니다.';
    } else if (latestVolume < avgVolume * 0.5) {
        volumeAnalysis = '최근 거래량이 평균보다 낮아 시장 관심이 감소했습니다.';
    } else {
        volumeAnalysis = '거래량이 평균 수준을 유지하고 있습니다.';
    }
    document.getElementById('volumeAnalysis').textContent = volumeAnalysis;

    // 가격 범위 분석
    const highPrice = Math.max(...data.map(d => d.high_price));
    const lowPrice = Math.min(...data.map(d => d.low_price));
    const priceRange = highPrice - lowPrice;
    const pricePosition = ((currentPrice - lowPrice) / priceRange * 100).toFixed(2);

    document.getElementById('priceRange').textContent = formatPrice(priceRange);
    document.getElementById('pricePosition').textContent = `${pricePosition}%`;

    let rangeAnalysis = '';
    if (pricePosition > 70) {
        rangeAnalysis = '현재가가 최고가에 가까워 고점 부근에 있습니다.';
    } else if (pricePosition < 30) {
        rangeAnalysis = '현재가가 최저가에 가까워 저점 부근에 있습니다.';
    } else {
        rangeAnalysis = '현재가가 가격 범위의 중간 부근에 위치해 있습니다.';
    }
    document.getElementById('rangeAnalysis').textContent = rangeAnalysis;
}

// 이동평균 계산
function calculateMA(data, period) {
    if (data.length < period) return 0;
    const recent = data.slice(-period);
    const sum = recent.reduce((acc, d) => acc + d.trade_price, 0);
    return sum / period;
}

// 가격 포맷팅
function formatPrice(price) {
    return new Intl.NumberFormat('ko-KR', {
        style: 'currency',
        currency: 'KRW',
        maximumFractionDigits: 0
    }).format(price);
}

// 날짜 포맷팅
function formatDate(dateString) {
    const date = new Date(dateString);
    return `${date.getMonth() + 1}/${date.getDate()}`;
}
