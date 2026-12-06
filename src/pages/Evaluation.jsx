// Evidence page for the advanced component (Direction 2): offline comparison against baselines on
// simulated learners + online metrics logged from real use of the recommendations.
import { useState } from 'react';
import { Badge, Button, Card, DataTable, Field, Heading, Metric, Notice } from '../components';
import { personalApi } from '../api';
import { RemoteState, useRemote } from './Student';

const METRICS = [
  ['precisionAtK', 'Precision@3'],
  ['ndcgAtK', 'NDCG@3'],
  ['hitRateAt1', 'HitRate@1'],
  ['feasibilityRate', 'Khả thi'],
  ['catalogCoverage', 'Độ phủ'],
];

export function Evaluation() {
  const [learners, setLearners] = useState(500);
  const remote = useRemote(() => personalApi.benchmark(learners), [learners]);
  const data = remote.data;
  const proposed = data?.results.find((r) => r.key === 'proposed');
  const max = data ? Math.max(...data.results.map((r) => r.ndcgAtK), 1) : 1;
  return (
    <>
      <Heading
        title="Đánh giá thuật toán gợi ý"
        description="So sánh mô hình cá nhân hóa với hai phương pháp cơ sở (spec 5.2)."
      />
      <div className="catalog-filters">
        <Field
          label="Số học viên mô phỏng"
          as="select"
          value={learners}
          onChange={(event) => setLearners(Number(event.target.value))}
        >
          {[200, 500, 1000, 2000].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Field>
        <Button variant="secondary" onClick={remote.reload}>
          Chạy lại
        </Button>
      </div>
      <RemoteState loading={remote.loading && !data} error={remote.error} onRetry={remote.reload}>
        {data && (
          <>
            <div className="metrics">
              <Metric
                label="NDCG@3 mô hình đề xuất"
                value={proposed.ndcgAtK + '%'}
                note={'± ' + proposed.ndcgCi95 + ' (KTC 95%)'}
              />
              <Metric
                label="Chênh lệch với baseline tốt nhất"
                value={(data.summary.ndcgGainOverBestBaseline >= 0 ? '+' : '') + data.summary.ndcgGainOverBestBaseline + ' điểm'}
                note={data.summary.bestBaseline}
              />
              <Metric
                label="Học viên mô phỏng"
                value={data.setup.simulatedLearners}
                note={data.setup.catalogSize + ' khóa · seed ' + data.setup.seed}
              />
            </div>
            <Card>
              <h2>NDCG@3 theo phương pháp</h2>
              <div className="score-bars">
                {data.results.map((r) => (
                  <div className="score-bar" key={r.key} style={{ gridTemplateColumns: '260px 1fr 56px' }}>
                    <span className={r.key === 'proposed' ? 'eval-highlight' : ''}>{r.name}</span>
                    <span className="score-bar-track">
                      <span
                        className={'score-bar-fill ' + (r.key === 'proposed' ? '' : 'baseline')}
                        style={{ width: (r.ndcgAtK / max) * 100 + '%' }}
                      />
                    </span>
                    <small>{r.ndcgAtK}%</small>
                  </div>
                ))}
              </div>
            </Card>
            <DataTable
              caption="Kết quả đánh giá offline"
              rows={data.results.map((r) => ({ ...r, id: r.key }))}
              columns={[
                {
                  key: 'name',
                  label: 'Phương pháp',
                  render: (row) =>
                    row.key === 'proposed' ? <strong>{row.name}</strong> : row.name,
                },
                ...METRICS.map(([key, label]) => ({
                  key,
                  label,
                  render: (row) => row[key] + '%',
                })),
              ]}
            />
            <Card>
              <h2>Phương pháp đánh giá</h2>
              <p>
                <Badge>Ground truth</Badge> {data.methodology.groundTruth}
              </p>
              <p>
                <Badge>Dữ liệu quan sát</Badge> {data.methodology.observations}
              </p>
              <p>
                <Badge>Chỉ số</Badge> {data.methodology.metrics}
              </p>
              <Notice tone="warning" title="Giới hạn" icon="lock-keyhole">
                {data.methodology.limitations}
              </Notice>
            </Card>
            <Card>
              <h2>Chỉ số online (từ sử dụng thật)</h2>
              <div className="metrics">
                <Metric label="Lượt hiển thị gợi ý" value={data.online.impressions} />
                <Metric
                  label="Tỷ lệ nhấp (CTR)"
                  value={data.online.clickThroughRate + '%'}
                  note={data.online.clicks + ' lượt nhấp'}
                />
                <Metric
                  label="Gợi ý → đăng ký"
                  value={data.online.enrolmentRate + '%'}
                  note={data.online.enrolments + ' lượt đăng ký'}
                />
              </div>
              <small>
                Ghi nhận khi học viên xem Dashboard, nhấp vào khóa được gợi ý và đăng ký khóa đó.
              </small>
            </Card>
          </>
        )}
      </RemoteState>
    </>
  );
}
