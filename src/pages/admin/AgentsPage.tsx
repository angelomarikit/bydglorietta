import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { agentLabel } from "../../components/AgentDirectory";
import { deleteAgent, listAgents, pageAddress, reorderAgents, setAgentHidden, type ManagedAgent } from "../../lib/agents";

export function AgentsPage() {
  const [agents, setAgents] = useState<ManagedAgent[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [loading, setLoading] = useState(true);

  const [savingOrder, setSavingOrder] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const dragging = useRef<number | null>(null);
  const latest = useRef<ManagedAgent[]>([]);
  const startKeys = useRef<string[]>([]);
  const board = useRef<HTMLDivElement>(null);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const next = await listAgents();
      latest.current = next;
      setAgents(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The sales agent list could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function moveAgent(toIndex: number) {
    const fromIndex = dragging.current;
    if (fromIndex === null || fromIndex === toIndex) return;
    const next = [...latest.current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    latest.current = next;
    dragging.current = toIndex;
    setActiveKey(latest.current[toIndex]?.pageIdentifier ?? null);
    setAgents(next);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || savingOrder) return;
    const card = (event.target as HTMLElement).closest<HTMLElement>("[data-key]");
    const key = card?.dataset.key;
    if (!key) return;
    const index = latest.current.findIndex((agent) => agent.pageIdentifier === key);
    if (index < 0) return;
    dragging.current = index;
    startKeys.current = latest.current.map((agent) => agent.pageIdentifier);
    event.currentTarget.setPointerCapture(event.pointerId);
    setActiveKey(key);
  }

  function dragOver(event: PointerEvent<HTMLDivElement>) {
    if (dragging.current === null || !board.current) return;
    const cards = [...board.current.querySelectorAll<HTMLElement>("[data-key]")];
    let closestIndex = -1;
    let closestDistance = Number.POSITIVE_INFINITY;
    cards.forEach((card, index) => {
      if (index === dragging.current) return;
      const rect = card.getBoundingClientRect();
      const x = event.clientX;
      const y = event.clientY;
      const withinX = x >= rect.left - 36 && x <= rect.right + 36;
      const withinY = y >= rect.top - 28 && y <= rect.bottom + 72;
      if (!withinX || !withinY) return;
      const distance = Math.abs(x - (rect.left + rect.width / 2)) + Math.abs(y - (rect.top + rect.height / 2)) * 0.2;
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });
    if (closestIndex >= 0) moveAgent(closestIndex);
  }

  async function finishDrag() {
    if (dragging.current === null) return;
    const changed = latest.current.map((agent) => agent.pageIdentifier).join("|") !== startKeys.current.join("|");
    dragging.current = null;
    setActiveKey(null);
    if (!changed) return;
    setSavingOrder(true);
    setError("");
    try {
      await reorderAgents(latest.current.map((agent) => agent.pageIdentifier));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The sales team order could not be saved.");
      await refresh();
    } finally {
      setSavingOrder(false);
    }
  }

  async function copy(identifier: string) {
    await navigator.clipboard.writeText(pageAddress(identifier));
    setCopied(identifier);
    window.setTimeout(() => setCopied(""), 2000);
  }

  async function toggle(agent: ManagedAgent) {
    const next = !agent.hidden;
    const question = next
      ? `Hide ${agent.fullName}'s page? The link will stop opening.`
      : `Show ${agent.fullName}'s page again?`;
    if (!window.confirm(question)) return;
    setError("");
    try {
      await setAgentHidden(agent.pageIdentifier, next);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The page could not be updated.");
    }
  }

  async function remove(agent: ManagedAgent) {
    const question = `Delete ${agent.fullName}? This removes the page, the link, and the uploaded photos and video. This cannot be undone.`;
    if (!window.confirm(question)) return;
    setError("");
    try {
      await deleteAgent(agent);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The sales agent could not be deleted.");
    }
  }

  return (
    <div className="admin-panel wide">
      <div className="admin-heading">
        <div>
          <p className="kicker">Sales Agents</p>
          <h1>Sales Agents</h1>
        </div>
        <Link className="btn gold" to="/admin/agents/new">
          Add Sales Agent
        </Link>
      </div>
      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <p aria-busy="true">Loading sales agents.</p>
      ) : agents.length === 0 ? (
        <p>No sales agents yet.</p>
      ) : (
        <>
          <p className="muted agent-order-note">Hold any part of a portrait, including the name, and drag it sideways.</p>
          <div
            className="agent-order"
            ref={board}
            onPointerDown={startDrag}
            onPointerMove={dragOver}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
          >
            {agents.map((agent) => {
              const label = agentLabel(agent.fullName);
              return (
                <div
                  key={agent.pageIdentifier}
                  className={activeKey === agent.pageIdentifier ? "agent-directory-card dragging" : "agent-directory-card"}
                  data-key={agent.pageIdentifier}
                  role="button"
                  tabIndex={0}
                  aria-label={`Move ${agent.fullName}`}
                >
                  <span className="drag-hint">Drag</span>
                  {agent.photoUrl ? (
                    <img src={agent.photoUrl} alt="" draggable={false} />
                  ) : (
                    <span className="agent-directory-fallback" aria-hidden="true">
                      {agent.fullName.trim().slice(0, 1)}
                    </span>
                  )}
                  <span className="agent-directory-name">
                    <strong>{label.name}</strong>
                    {label.position && <small>{label.position}</small>}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="agent-list">
          {agents.map((agent) => {
            const address = pageAddress(agent.pageIdentifier);
            return (
              <article key={agent.pageIdentifier} className="agent-row">
                <div>
                  <h2>{agent.fullName}</h2>
                  <p>{agent.contactNumber}</p>
                  <p className="muted">{agent.hidden ? "Hidden" : "Active"}</p>
                  <a href={address}>{address}</a>
                </div>
                <div className="admin-actions">
                  <button className="btn quiet" type="button" onClick={() => copy(agent.pageIdentifier)}>
                    {copied === agent.pageIdentifier ? "Copied" : "Copy Link"}
                  </button>
                  <a className="btn quiet" href={address} target="_blank" rel="noreferrer">
                    View Page
                  </a>
                  <Link className="btn" to={`/admin/agents/${agent.pageIdentifier}`}>
                    Edit Details
                  </Link>
                  <button className="btn" type="button" onClick={() => toggle(agent)}>
                    {agent.hidden ? "Show Page" : "Hide Page"}
                  </button>
                  <button className="btn" type="button" onClick={() => remove(agent)}>
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        </>
      )}
    </div>
  );
}
