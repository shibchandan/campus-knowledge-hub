import { useEffect, useState } from "react";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { useCollege } from "../college/CollegeContext";
import { apiClient } from "../lib/apiClient";
import { Spinner, SkeletonCard } from "../components/LoadingStates";
import { useAuth } from "../auth/AuthContext";
import { useConfirm } from "../ui/ConfirmContext";
import { useNavigate, Link } from "react-router-dom";
import { useToast } from "../ui/ToastContext";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
export function AiStudioPage() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { showError } = useToast();
  const { selectedCollege } = useCollege();
  const [question, setQuestion] = useState("");
  const [intent, setIntent] = useState("general");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyBusyId, setHistoryBusyId] = useState("");
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyLimit, setHistoryLimit] = useState(3);
  const [files, setFiles] = useState([]);
  const [expandedHistoryItems, setExpandedHistoryItems] = useState({});

  const toggleExpand = (id) => {
    setExpandedHistoryItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  async function loadMeta() {
    if (!user) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    try {
      const historyResponse = await apiClient.get("/ai/history");
      setHistory(historyResponse.data.data);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    loadMeta();
  }, []);

  async function handleAsk(event) {
    event.preventDefault();
    if (!user) {
      showError("Please log in to use AI features.");
      navigate("/login");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const response = await apiClient.post("/ai/ask", {
        question,
        intent,
        collegeName: selectedCollege?.name || "",
        files: files.map(f => ({ mimeType: f.mimeType, data: f.data }))
      });
      setAnswer(response.data.data);
      setQuestion("");
      setFiles([]);
      await loadMeta();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to get AI response.");
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(event) {
    const selected = Array.from(event.target.files);
    
    const filesToProcess = selected.slice(0, 3);
    
    const readers = filesToProcess.map(file => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          resolve({
            name: file.name,
            mimeType: file.type,
            data: e.target.result
          });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    });

    Promise.all(readers).then(base64Files => {
      setFiles(base64Files);
    }).catch(() => {
      setError("Failed to process attached files.");
    });
  }

  async function handleDeleteHistoryItem(historyId) {
    const isConfirmed = await confirm({
      title: "Delete Chat",
      message: "Are you sure you want to delete this chat history? This cannot be undone.",
      confirmText: "Delete Chat",
      intent: "danger"
    });
    if (!isConfirmed) return;

    const confirmed = window.confirm("Are you sure you want to delete this AI history item?");
    if (!confirmed) {
      return;
    }
    setHistoryBusyId(historyId);
    setError("");

    try {
      await apiClient.delete(`/ai/history/${historyId}`);
      setHistory((current) => current.filter((item) => item._id !== historyId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to delete AI history item.");
    } finally {
      setHistoryBusyId("");
    }
  }

  async function handleClearHistory() {
    const isConfirmed = await confirm({
      title: "Clear All History",
      message: "Are you sure you want to completely wipe your AI chat history?",
      confirmText: "Clear History",
      intent: "danger"
    });
    if (!isConfirmed) return;

    const confirmed = window.confirm("Are you sure you want to clear all your AI history? This cannot be undone.");
    if (!confirmed) {
      return;
    }
    setHistoryBusyId("all");
    setError("");

    try {
      await apiClient.delete("/ai/history");
      setHistory([]);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to clear AI history.");
    } finally {
      setHistoryBusyId("");
    }
  }

  function handleLoadHistory(item) {
    setQuestion(item.question);
    setAnswer(item.answer);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="page-stack">
      <div className="panel-card" style={{ fontSize: "0.875rem", color: "var(--glass-text-secondary)" }}>
        AI Study Studio is powered by the <strong>Google Gemini API</strong>. Prompts, accessible course context, and uploaded files are sent to Gemini and saved in your AI History. Do not submit passwords, ID cards, or sensitive personal data. Always verify AI answers against your official syllabus.
      </div>



      <SectionCard
        title="AI Learning Engine"
        description="Ask academic questions and get clean, category-wise answers."
        variant="hero"
      >
        <form className="panel-form" onSubmit={handleAsk}>
          <label className="auth-field">
            <span>Intent</span>
            <select value={intent} onChange={(event) => setIntent(event.target.value)}>
              <option value="general">General Q&A</option>
              <option value="lecture-summary">Lecture Summary</option>
              <option value="pyq-answer">PYQ Answering</option>
              <option value="study-recommendations">Study Recommendations</option>
            </select>
          </label>

          <label className="auth-field">
            <span>Ask your question</span>
            <textarea
              className="panel-textarea"
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Example: Summarize the uploaded DBMS lecture and connect it with PYQ topics."
              required
              rows={4}
              value={question}
            />
          </label>

          <label className="auth-field">
            <span>Attach Screenshots / PDFs (Max 3)</span>
            <input 
              type="file" 
              multiple 
              accept="image/png,image/jpeg,application/pdf"
              onChange={handleFileChange}
              style={{ padding: '0.5rem 0' }}
            />
            {files.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                {files.map((f, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--glass-bg-subtle)', border: '1px solid var(--glass-border)', padding: '4px 10px', borderRadius: '6px', fontSize: '0.8rem', color: 'var(--glass-text-primary)' }}>
                    <PortalIcon name="file" size={13} />
                    <span>{f.name}</span>
                  </span>
                ))}
              </div>
            )}
          </label>
          <button className="auth-submit" disabled={loading} type={user ? "submit" : "button"} onClick={user ? undefined : handleAsk} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
            {loading ? (
              <span className="btn-spinner-container">
                <Spinner size="sm" /> Generating...
              </span>
            ) : (
              user ? "Ask AI" : (
                <>
                  <PortalIcon name="lock" size={14} />
                  <span>Ask AI</span>
                </>
              )
            )}
          </button>
        </form>
        {error ? <p className="auth-error">{error}</p> : null}
      </SectionCard>

      {answer ? (
        <SectionCard title={answer.title || "AI Answer"} description={answer.summary || ""}>
          <div className="panel-list">
            {(answer.categories || []).map((section) => (
              <article className="panel-card" key={section.heading}>
                <h3>{section.heading}</h3>
                <div className="ai-points">
                  {(section.points || []).map((point, index) => (
                    <div key={index} className="ai-point" style={{ marginBottom: "0.5rem" }}>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          code({ node, inline, className, children, ...props }) {
                            const match = /language-(\w+)/.exec(className || "");
                            return !inline && match ? (
                              <SyntaxHighlighter
                                {...props}
                                children={String(children).replace(/\n$/, "")}
                                style={vscDarkPlus}
                                language={match[1]}
                                customStyle={{ borderRadius: "8px", marginTop: "0.5rem", maxWidth: "100%", overflowX: "auto" }}
                              />
                            ) : (
                              <code {...props} className={className} style={{ background: "var(--glass-border)", padding: "0.15rem 0.3rem", borderRadius: "4px", color: "var(--color-primary)", fontFamily: "monospace" }}>
                                {children}
                              </code>
                            );
                          }
                        }}
                      >
                        {point.replace(/\\n/g, '\n')}
                      </ReactMarkdown>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>

          {answer.debug ? (
            <article className="panel-card">
              <p className="muted">Debug: {answer.debug}</p>
            </article>
          ) : null}


          {answer.externalLinks?.length > 0 ? (
            <article className="ai-history-card answer-source-card" style={{ marginTop: '16px', background: 'var(--glass-bg-subtle)', border: '1px solid var(--glass-border)' }}>
              <h3 style={{ marginBottom: '12px' }}>External Web Resources</h3>
              <ul className="ai-points" style={{ listStyle: 'none', paddingLeft: 0 }}>
                {answer.externalLinks.map((link, i) => (
                  <li key={i} style={{ marginBottom: '8px' }}>
                    <a href={link.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <PortalIcon name="globe" size={14} />
                      <span>{link.title || link.url}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}
        </SectionCard>
      ) : null}

      {user ? (
        <SectionCard
          title="My AI History"
          description="Recent questions and answers saved for this student account."
        >
        {history.length ? (
          <div className="panel-actions">
            <button
              className="action-button reject"
              disabled={historyBusyId === "all"}
              onClick={handleClearHistory}
              type="button"
            >
              {historyBusyId === "all" ? "Clearing..." : "Clear History"}
            </button>
          </div>
        ) : null}
        {!historyLoading && !history.length ? <p className="muted">No AI history yet. Ask your first question.</p> : null}
        <div className="panel-list">
          {historyLoading ? (
            <SkeletonCard count={2} />
          ) : (
            <>
              {history.slice(0, historyLimit).map((item) => (
                <article className="panel-card" key={item._id}>
                  <h3>{item.question}</h3>
                  <p className="muted">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                  <p 
                    className="summary-text" 
                    title={expandedHistoryItems[item._id] ? "Click to collapse" : "Click to expand"}
                    style={{ cursor: "pointer", ...(expandedHistoryItems[item._id] ? { WebkitLineClamp: "unset", display: "block" } : {}) }}
                    onClick={() => toggleExpand(item._id)}
                  >
                    {item.answer?.summary || (typeof item.answer === "string" ? item.answer : "No answer saved.")}
                  </p>

                  <div className="panel-actions">
                    <button
                      className="action-button"
                      style={{ background: 'var(--color-primary)', color: 'white', borderColor: 'var(--color-primary)' }}
                      onClick={() => handleLoadHistory(item)}
                      type="button"
                    >
                      Load Full Answer
                    </button>
                    <button
                      className="action-button reject"
                      disabled={historyBusyId === item._id}
                      onClick={() => handleDeleteHistoryItem(item._id)}
                      type="button"
                    >
                      {historyBusyId === item._id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              ))}
              {history.length > historyLimit ? (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
                  <button className="open-college-button" onClick={() => setHistoryLimit(curr => curr + 3)} type="button">Load More</button>
                </div>
              ) : null}
              {historyLimit > 3 && history.length <= historyLimit ? (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
                  <button className="open-college-button" onClick={() => setHistoryLimit(3)} type="button">Show Less</button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </SectionCard>
      ) : null}
    </div>
  );
}
