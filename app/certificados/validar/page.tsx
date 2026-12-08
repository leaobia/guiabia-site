import CodeForm from "./CodeForm";

export default function ValidarCertificado() {
  return (
    <div className="cert-page">
      <section className="rp-card cert-card">
        <div className="cert-head">
          <span className="cert-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z M8.5 12l2.5 2.5 4.5-5" />
            </svg>
          </span>
          <h1>Validar certificado</h1>
          <p className="rp-muted">
            Digite o código de validação para conferir se um certificado de curso ou evento do GuiaBia é autêntico.
          </p>
        </div>
        <CodeForm />
      </section>
    </div>
  );
}
