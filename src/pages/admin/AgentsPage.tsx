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
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dragging = useRef<number | null>(null);
  const latest = useRef<ManagedAgent[]>([]);
  const startKeys = useRef<string[]>([]);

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
    setActiveIndex(toIndex);
    setAgents(next);
  }

  function startDrag(event: PointerEvent<HTMLElement>, index: number) {
    if (event.button !== 0 || savingOrder) return;
    dragging.current = index;
    startKeys.current = latest.current.map((agent) => agent.pageIdentifier);
    event.currentTarget.setPointerCapture(event.pointerId);
    setActiveIndex(index);
  }

  function dragOver(event: PointerEvent<HTMLElement>) {
    if (dragging.current === null) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-key]");
    const key = hit?.dataset.key;
    if (!key) return;
    const toIndex = latest.current.findIndex((agent) => agent.pageIdentifier === key);
    if (toIndex >= 0) moveAgent(toIndex);
  }

  async function finishDrag() {
    if (dragging.current === null) return;
    const changed = latest.current.map((agent) => agent.pageIdentifier).join("|") !== startKeys.current.join("|");
    dragging.current = null;
    setActiveIndex(null);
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
          <p className="muted agent-order-note">Drag a portrait to change the order on the sales team.</p>
          <div className="agent-order">
            {agents.map((agent, index) => {
              const label = agentLabel(agent.fullName);
              return (
                <div
                  key={agent.pageIdentifier}
                  className={activeIndex === index ? "agent-directory-card dragging" : "agent-directory-card"}
                  data-key={agent.pageIdentifier}
                  role="button"
                  tabIndex={0}
                  aria-label={`Move ${agent.fullName}`}
                  onPointerDown={(event) => startDrag(event, index)}
                  onPointerMove={dragOver}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                >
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
