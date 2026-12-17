import { useEffect, useRef, useState } from 'react';
import { Package, History, X, Eye, CheckCircle2, XCircle } from 'lucide-react';
import { api, boqUrl, fmtDate, fmtDateTime } from '../api.js';
import { Badge, Loader, ErrorBox, Empty, Modal } from '../components/ui.jsx';

const FILTERS = ['', 'Pending Head Approval', 'Pending Approval', 'Approved', 'PO Created', 'Rejected'];
const CATEGORIES = ['', 'Sheet Material', 'Steel Material', 'Civil Material'];
const MR_PERCENT = { 'Pending Head Approval': 0, 'Pending Approval': 10, Approved: 30, 'PO Created': 40, Ordered: 50, Processing: 60, Dispatched: 70, 'In Transit': 80, 'Reached Site': 100, Rejected: 0 };
const mrPct = (m) => (m.status === 'Rejected' ? 0 : (MR_PERCENT[m.deliveryStage] != null ? MR_PERCENT[m.deliveryStage] : (MR_PERCENT[m.status] || 0)));
const isPendingHead = (m) => m.status === 'Pending Head Approval';

// Execution Head dashboard — review material requests raised by the team: edit if needed, then
// Approve & forward to Procurement, or Reject with a reason. Also tracks every forwarded request
// and its Procurement status, with full history.
export default function MaterialRequests() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState('');
  const [history, setHistory] = useState(null);
  const [review, setReview] = useState(null);
  const first = useRef(true);

  const load = () => {
    api('/materials').then((d) => setRows(d.requests || [])).catch((e) => setErr(e.message)).finally(() => { first.current = false; });
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  const count = (s) => (rows || []).filter((r) => r.status === s).length;
  const shown = (rows || []).filter((r) => !status || r.status === status);
  const pendingCount = count('Pending Head Approval');

  return (
    <div>
      <div className="page-head">
        <div><h2>Material Requests</h2><div className="muted">Review team requests, then approve &amp; forward to Procurement — or reject</div></div>
      </div>

      {pendingCount > 0 && status !== 'Pending Head Approval' && (
        <div className="alert" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span><strong>{pendingCount}</strong> request{pendingCount > 1 ? 's' : ''} from your team {pendingCount > 1 ? 'are' : 'is'} awaiting your approval.</span>
          <button className="btn sm" onClick={() => setStatus('Pending Head Approval')}>Review now</button>
        </div>
      )}

      <div className="filters">
        {FILTERS.map((s) => (
          <button key={s || 'all'} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)} style={{ padding: '6px 12px', borderRadius: 999, border: '1px solid #e2e8f0', background: status === s ? '#1e1b4b' : (s === 'Pending Head Approval' && count(s) ? '#fff7ed' : '#fff'), color: status === s ? '#fff' : (s === 'Pending Head Approval' && count(s) ? '#9a3412' : '#334155'), cursor: 'pointer', fontSize: 13 }}>
            {s === 'Pending Head Approval' ? 'To Approve' : (s || 'All')}{s && ` (${count(s)})`}
          </button>
        ))}
      </div>

      <ErrorBox error={err} />
      {rows === null && first.current ? <Loader /> : shown.length === 0 ? (
        <Empty icon={Package} title={status ? `No ${status === 'Pending Head Approval' ? 'requests to approve' : status + ' requests'}` : 'No material requests yet'}>Requests raised by your team appear here for approval.</Empty>
      ) : (
        <div className="panel no-pad">
          <div className="table-wrap">
            <table className="table responsive">
              <thead><tr><th>Ref</th><th>Project</th><th>Category</th><th>Material</th><th>Qty</th><th>BOQ</th><th>Requested</th><th>Status</th><th>PO</th><th></th></tr></thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Ref" className="small muted">{m.ref || '—'}</td>
                    <td data-label="Project">{m.projectName}{m.handoverRef && <div className="muted small">{m.handoverRef}</div>}</td>
                    <td data-label="Category">{m.category ? <span className="act-tag">{m.category}</span> : <span className="muted small">—</span>}</td>
                    <td data-label="Material"><strong>{m.material}</strong>{m.spec && <div className="muted small">{m.spec}</div>}{m.status === 'Rejected' && m.rejectReason && <div className="small danger">Rejected: {m.rejectReason}</div>}</td>
                    <td data-label="Qty">{m.qty || '—'} {m.unit}</td>
                    <td data-label="BOQ" className="small">{(m.boq || []).length ? (m.boq).map((b) => (<a key={b.fileId} href={boqUrl(m.id, b.fileId)} target="_blank" rel="noopener noreferrer" title={b.filename} style={{ marginRight: 8 }}><Eye size={13} style={{ verticalAlign: '-2px' }} /></a>)) : '—'}</td>
                    <td data-label="Requested" className="small">{fmtDate(m.createdAt)}<div className="muted">{m.createdBy?.name}</div></td>
                    <td data-label="Status"><Badge value={isPendingHead(m) ? 'Awaiting approval' : (m.deliveryStage || m.status)} />{m.status !== 'Rejected' && !isPendingHead(m) && <div className="muted small">{mrPct(m)}%{m.deliveryStage === 'Reached Site' ? ' · reached site' : ''}</div>}</td>
                    <td data-label="PO" className="small">{m.poRef || '—'}</td>
                    <td data-label="">
                      {isPendingHead(m)
                        ? <button className="btn primary sm" onClick={() => setReview(m)}><CheckCircle2 size={14} /> Review</button>
                        : <button className="btn ghost sm" onClick={() => setHistory(m)}><History size={14} /> History</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {review && <ReviewModal request={review} onClose={() => setReview(null)} onDone={() => { setReview(null); load(); }} />}

      {history && (
        <Modal title={`${history.ref || 'Request'} · ${history.material}`} onClose={() => setHistory(null)}>
          <div className="muted small" style={{ marginBottom: 10 }}>{history.projectName} · Qty {history.qty || '—'} {history.unit} · <Badge value={history.status} /></div>
          {history.status === 'Rejected' && history.rejectReason && <div className="alert error" style={{ marginBottom: 10 }}>Rejection reason: {history.rejectReason}</div>}
          {history.poRef && <div className="alert success" style={{ marginBottom: 10 }}>Purchase Order: {history.poRef}</div>}
          <div className="timeline">
            {(history.statusLog || []).map((l, i) => (
              <div key={i} className="tl-item">
                <div className="tl-dot" />
                <div className="tl-body">
                  <div className="tl-top">
                    <div className="tl-who"><Badge value={l.to} /><span className="side">{l.portal === 'procurement' ? 'Procurement' : 'Execution'}</span></div>
                    <div className="tl-time">{fmtDateTime(l.at)}</div>
                  </div>
                  <div className="tl-msg">{l.note || `by ${l.by}`}</div>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

// Head review modal — edit the request, then Approve & forward to Procurement, or Reject with a reason.
function ReviewModal({ request, onClose, onDone }) {
  const [f, setF] = useState({
    material: request.material || '', spec: request.spec || '', qty: request.qty != null ? String(request.qty) : '',
    unit: request.unit || '', category: request.category || '', neededBy: request.neededBy || '', notes: request.notes || '',
  });
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const body = () => ({ material: f.material.trim(), spec: f.spec.trim(), qty: Number(f.qty) || 0, unit: f.unit.trim(), category: f.category, neededBy: f.neededBy.trim(), notes: f.notes.trim() });

  const approve = async () => {
    if (!f.material.trim()) { setErr('Material name cannot be empty.'); return; }
    setErr(''); setBusy('approve');
    try { await api(`/materials/${request.id}/approve`, { method: 'PATCH', body: body() }); onDone(); }
    catch (e) { setErr(e.message || 'Could not approve.'); setBusy(''); }
  };
  const reject = async () => {
    if (!reason.trim()) { setErr('Enter a reason for rejection.'); return; }
    setErr(''); setBusy('reject');
    try { await api(`/materials/${request.id}/reject`, { method: 'PATCH', body: { reason: reason.trim() } }); onDone(); }
    catch (e) { setErr(e.message || 'Could not reject.'); setBusy(''); }
  };

  const inp = { width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14 };
  const lbl = { fontSize: 12, fontWeight: 700, color: '#475569', margin: '10px 0 4px' };

  return (
    <Modal title={`Review request · ${request.ref || ''}`} onClose={onClose}>
      <div className="muted small" style={{ marginBottom: 8 }}>{request.projectName} · Requested by {request.createdBy?.name || '—'}</div>
      <div style={lbl}>Material / Item</div>
      <input style={inp} value={f.material} onChange={set('material')} />
      <div style={lbl}>Specification</div>
      <input style={inp} value={f.spec} onChange={set('spec')} placeholder="Grade, size, make…" />
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><div style={lbl}>Quantity</div><input style={inp} value={f.qty} onChange={set('qty')} inputMode="numeric" /></div>
        <div style={{ flex: 1 }}><div style={lbl}>Unit</div><input style={inp} value={f.unit} onChange={set('unit')} placeholder="Nos / kg / m" /></div>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><div style={lbl}>Category</div><select style={inp} value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{c || '—'}</option>)}</select></div>
        <div style={{ flex: 1 }}><div style={lbl}>Needed by</div><input style={inp} value={f.neededBy} onChange={set('neededBy')} placeholder="YYYY-MM-DD" /></div>
      </div>
      <div style={lbl}>Notes</div>
      <textarea style={{ ...inp, minHeight: 56 }} value={f.notes} onChange={set('notes')} placeholder="Any note for Procurement" />
      {rejecting && (<><div style={lbl}>Reason for rejection</div><textarea style={{ ...inp, minHeight: 56 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this request rejected?" /></>)}
      {err && <div className="alert error" style={{ marginTop: 10 }}>{err}</div>}

      <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
        {rejecting ? (<>
          <button className="btn ghost" disabled={busy} onClick={() => { setRejecting(false); setErr(''); }}>Back</button>
          <button className="btn danger" disabled={busy === 'reject'} onClick={reject}><XCircle size={15} /> Confirm reject</button>
        </>) : (<>
          <button className="btn danger ghost" disabled={busy} onClick={() => { setRejecting(true); setErr(''); }}><XCircle size={15} /> Reject</button>
          <button className="btn primary" disabled={busy === 'approve'} onClick={approve}><CheckCircle2 size={15} /> {busy === 'approve' ? 'Forwarding…' : 'Approve & forward'}</button>
        </>)}
      </div>
    </Modal>
  );
}
