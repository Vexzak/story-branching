import { useEffect } from 'react';
import {
  AttemptsDonut,
  PassOutcomeDonut,
  SceneAttemptsChart,
  SceneReachChart,
} from './StoryAnalyticsCharts';
import InfoTip from './InfoTip';

function DetailTile({ label, value, hint, color, tip }) {
  return (
    <div className="story-detail-tile" style={{ '--story-accent': color }}>
      <span>{label}{tip && <InfoTip text={tip} />}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

function Highlight({ title, scene, detail, color, tone, tip }) {
  return (
    <div className={`story-highlight story-highlight-${tone}`} style={{ '--story-accent': color }}>
      <span>{title}{tip && <InfoTip text={tip} />}</span>
      {scene ? <>
        <strong>{scene.title}</strong>
        <small>{detail(scene)}</small>
      </> : <small>Kulang pa ang datos ng paglalaro.</small>}
    </div>
  );
}

function Panel({ title, subtitle, tip, children, className = '' }) {
  return (
    <section className={`analytics-panel story-detail-chart-panel ${className}`}>
      <div className="analytics-panel-heading"><div><h3>{title}{tip && <InfoTip text={tip} />}</h3><p>{subtitle}</p></div></div>
      {children}
    </section>
  );
}

export default function StoryDetailsModal({ story, onClose }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const scenesWithData = story.scenes.filter((scene) => scene.reachedStudents > 0);
  const hasSceneAttempts = story.scenes.some((scene) => scene.passedStudents > 0);
  const maxWrong = Math.max(1, ...story.mostWrongAnswers.map((a) => Number(a.selections) || 0));

  return (
    <div className="story-modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="story-modal" style={{ '--story-accent': story.color }} role="dialog" aria-modal="true" aria-labelledby="story-modal-title">
        <header className="story-modal-header" style={{ '--story-accent': story.color }}>
          <div className="story-modal-title-row">
            {story.coverImage
              ? <img crossOrigin="anonymous" src={story.coverImage} alt="" className="story-modal-cover" />
              : <span className="story-modal-cover story-modal-cover-fallback" aria-hidden="true">📖</span>}
            <div>
              <p className="story-modal-eyebrow">Ulat ng kuwento</p>
              <h2 id="story-modal-title">{story.title}</h2>
            </div>
          </div>
          <button type="button" className="story-modal-close" aria-label="Isara ang ulat ng kuwento" onClick={onClose}>×</button>
        </header>

        <div className="story-modal-body">
          <div className="story-detail-tiles">
            <DetailTile tip="Porsyento ng mga nagsimula sa kuwentong ito na nakatapos nito." label="Antas ng tagumpay" value={`${story.successRate}%`} hint="mga mag-aaral na nakatapos" color={story.color} />
            <DetailTile tip="Bilang ng natatanging mag-aaral na nagsimulang maglaro ng kuwentong ito." label="Mga mag-aaral na nagsimula" value={story.startedStudents} color={story.color} />
            <DetailTile tip="Bilang ng mag-aaral na umabot sa dulo ng kuwento." label="Mga mag-aaral na nakatapos" value={story.finishedStudents} color={story.color} />
            <DetailTile tip="Karaniwang bilang ng pagsubok bago makapasa sa isang eksena. Mas mataas ang numero, mas mahirap ang kuwento." label="Karaniwang pagsubok bawat eksena" value={story.averageAttemptsPerScene ?? '—'} hint={story.averageAttemptsPerScene === null ? 'Wala pang naitalang nakapasa' : 'sa mga mag-aaral na nakapasa'} color={story.color} />
          </div>

          {!story.hasData ? (
            <div className="analytics-empty-state">
              <span aria-hidden="true">📖</span>
              <h3>Wala pang datos ng paglalaro</h3>
              <p>Lalabas dito ang progreso at mga pagsubok ng mag-aaral kapag sinimulan na nila ang kuwento.</p>
            </div>
          ) : <>
            <div className="story-highlights">
              <Highlight
                tone="hard" tip="Ang eksenang pinakamaraming pagsubok ang kinailangan bago makapasa; dito pinakanahihirapan ang mga mag-aaral."
                title="Pinakamahirap na eksena"
                scene={story.hardestScene}
                detail={(scene) => `Kinailangan ng mga mag-aaral ng ${scene.avgAttempts} pagsubok sa karaniwan bago makapasa.`}
                color={story.color}
              />
              <Highlight
                tone="drop" tip="Ang eksenang pinakamaraming nakarating pero wala pang naitatalang tamang sagot; posibleng dito sila natitigil."
                title="Pinakamaraming hindi pa nakapasa"
                scene={story.dropoffScene}
                detail={(scene) => `${scene.droppedOff} sa ${scene.reachedStudents} mag-aaral na nakarating sa eksenang ito ang wala pang naitatalang tamang sagot.`}
                color={story.color}
              />
            </div>

            <div className="modal-chart-pair">
              <Panel tip="Paghahambing ng mga nakapasa at ng mga nakarating sa eksena pero wala pang tamang sagot. Ang porsyento sa gitna ay ang bahagi ng nakapasa; mas mataas, mas maganda." title="Resulta ng mga eksena" subtitle="Nakapasa laban sa wala pang tamang sagot, sa lahat ng eksena.">
                <PassOutcomeDonut scenes={scenesWithData} color={story.color} />
              </Panel>
              <Panel tip="Ipinapakita kung nakapasa ang mga mag-aaral sa una, ikalawa, ikatlo, o ikaapat na pagsubok pataas. Kung malaki ang bahagi ng unang pagsubok, madali ang kuwento; kung malaki ang 4 o higit pa, mahirap ito. Ang numero sa gitna ay kabuuang pagpasa." title="Hati ng mga pagsubok" subtitle="Ilang pagsubok ang kinailangan bago makapasa.">
                {hasSceneAttempts
                  ? <AttemptsDonut scenes={story.scenes} color={story.color} />
                  : <p className="analytics-empty-chart">Lalabas ito kapag may mga mag-aaral nang nakapasa.</p>}
              </Panel>
            </div>

            <Panel tip="Bawat pares ng bar ay isang eksena: ang berde ay ang mga nakarating at ang kulay ng kuwento ay ang mga nakapasa. Malaking agwat ang nagpapakitang maraming natigil sa eksenang iyon." title="Mga mag-aaral na nakarating sa bawat eksena" subtitle="Ihambing ang bilang ng mga nakarating at nakapasa sa isang eksena.">
              {scenesWithData.length ? <SceneReachChart scenes={scenesWithData} color={story.color} /> : <p className="analytics-empty-chart">Wala pang naitalang pagpili sa mga eksena.</p>}
            </Panel>

            <Panel tip="Bawat bar ay isang eksena at hinahati ayon sa pagsubok kung kailan nakapasa ang mga mag-aaral. Mas maraming kulay ng ikalawa at higit pang pagsubok, mas mahirap ang eksena." title="Mga pagsubok bago makapasa" subtitle="Isang beses binibilang ang bawat mag-aaral sa bawat eksena, batay sa una niyang matagumpay na paglalaro.">
              {hasSceneAttempts ? <SceneAttemptsChart scenes={story.scenes} color={story.color} /> : <p className="analytics-empty-chart">Lalabas ang bilang ng mga pagsubok kapag may mga mag-aaral nang nakapasa sa mga eksena.</p>}
            </Panel>

            <section className="analytics-panel story-scene-list-panel">
              <div className="analytics-panel-heading"><div><h3>Mga tala sa bawat eksena<InfoTip text="Maikling buod ng bawat eksena: ilan ang nakarating, nakapasa, at ilang pagsubok ang karaniwang kailangan." /></h3><p>Maiikling buod ng progreso ng mga mag-aaral.</p></div></div>
              <ol className="story-scene-list">
                {story.scenes.map((scene, index) => {
                  const reached = Number(scene.reachedStudents) || 0;
                  const passed = Number(scene.passedStudents) || 0;
                  const rate = reached ? Math.round((passed / reached) * 100) : null;
                  return (
                    <li key={scene.id}>
                      <span className="story-scene-number" style={{ '--story-accent': story.color }}>Eksena {index + 1}</span>
                      <div>
                        <strong>{scene.title}</strong>
                        <p>{scene.insight}</p>
                        {rate !== null && (
                          <div className="scene-pass-row">
                            <span className="scene-pass-track" aria-hidden="true"><span style={{ width: `${rate}%`, background: story.color }} /></span>
                            <small>{rate}% nakapasa ({passed} sa {reached})</small>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section className="analytics-panel story-scene-list-panel">
              <div className="analytics-panel-heading"><div><h3>Pinakamadalas na napiling maling sagot<InfoTip text="Mga maling sagot na pinakamaraming beses napili. Kung may sagot na paulit-ulit na pinipili, maaaring nakalilito ang tanong o ang mga pagpipilian." /></h3><p>Ito ang mga maling sagot na pinakamadalas piliin ng mga mag-aaral.</p></div></div>
              {story.mostWrongAnswers.length ? (
                <ol className="wrong-answer-list">
                  {story.mostWrongAnswers.map((answer, index) => (
                    <li key={`${answer.sceneTitle}-${answer.choiceText}-${index}`}>
                      <span className="wrong-answer-rank">{index + 1}</span>
                      <div>
                        <strong>{answer.choiceText}</strong>
                        <small>{answer.sceneTitle}{answer.branchTitle ? ` → ${answer.branchTitle}` : ''}</small>
                        <span className="wrong-bar-track" aria-hidden="true"><span style={{ width: `${((Number(answer.selections) || 0) / maxWrong) * 100}%` }} /></span>
                      </div>
                      <b>{answer.selections} {answer.selections === 1 ? 'pili' : 'pili'}</b>
                    </li>
                  ))}
                </ol>
              ) : <p className="analytics-empty-chart">Wala pang naitalang maling sagot.</p>}
            </section>
          </>}
        </div>
      </section>
    </div>
  );
}
