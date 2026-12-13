import { photos } from "../data/content";
import { useWebsite } from "../components/website-context";
import { storedImage } from "../lib/website";

type Center = {
  name: string;
  branch: string;
  phone: string;
  email: string;
};

const contactTopics = ["Inquiries", "Concerns", "After Sales", "Warranty"];

function centersFrom(fields: Record<string, string>): Center[] {
  return [1, 2, 3, 4].flatMap((index) => {
    const center: Center = {
      name: fields[`center${index}Name`]?.trim() ?? "",
      branch: fields[`center${index}Branch`]?.trim() ?? "",
      phone: fields[`center${index}Phone`]?.trim() ?? "",
      email: fields[`center${index}Email`]?.trim() ?? "",
    };
    return center.name || center.branch || center.phone || center.email ? [center] : [];
  });
}

function phoneHref(value: string) {
  const digits = value.replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return `tel:${digits}`;
  if (digits.startsWith("0")) return `tel:+63${digits.slice(1)}`;
  return `tel:${digits}`;
}

export function ServicePage() {
  const { copy } = useWebsite();
  const service = copy.service;
  const centers = centersFrom(service);
  const phone = service.contactPhone.trim();
  const email = service.contactEmail.trim();
  const qrLink = service.qrLink.trim();
  const qrSrc = storedImage(service.qrVisual, photos.serviceQr);

  return (
    <main className="page service-page">
      <p className="kicker">{service.kicker}</p>
      <h1 className="page-title">{service.title}</h1>
      {service.intro.trim() && <p className="service-intro">{service.intro}</p>}

      <section className="service-contact" aria-labelledby="service-contact-title">
        <div className="service-contact-panel">
          <p className="kicker">BYD Contact Center</p>
          <h2 id="service-contact-title">{service.contactHeadline}</h2>
          <p className="service-contact-lead">{service.contactLead}</p>
          <ul className="service-topics">
            {contactTopics.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
          <dl className="service-contact-details">
            {phone && (
              <div>
                <dt>Call</dt>
                <dd>
                  <a href={phoneHref(phone)}>{phone}</a>
                </dd>
              </div>
            )}
            {service.contactHours.trim() && (
              <div>
                <dt>Hours</dt>
                <dd>{service.contactHours}</dd>
              </div>
            )}
            {email && (
              <div>
                <dt>{service.contactEmailIntro || "Email"}</dt>
                <dd>
                  <a href={`mailto:${email}`}>{email}</a>
                </dd>
              </div>
            )}
          </dl>
        </div>
        <figure className="service-visual">
          <img
            src={storedImage(service.contactVisual1, photos.serviceContact)}
            alt="BYD Contact Center support line for owners in the Philippines"
            loading="lazy"
            decoding="async"
          />
        </figure>
      </section>

      <section className="service-journey" aria-labelledby="service-journey-title">
        <figure className="service-visual">
          <img
            src={storedImage(service.contactVisual2, photos.serviceSupport)}
            alt="BYD Contact Center assistance throughout vehicle ownership"
            loading="lazy"
            decoding="async"
          />
        </figure>
        <div className="service-journey-copy">
          <h2 id="service-journey-title">Throughout your ownership</h2>
          <p>{service.contactJourney}</p>
        </div>
      </section>

      {centers.length > 0 && (
        <section className="service-branches" aria-labelledby="service-branches-title">
          <h2 id="service-branches-title" className="service-section-title">
            {service.branchesHeading}
          </h2>
          <div className="service-grid">
            {centers.map((center) => (
              <article className="service-card" key={`${center.name}-${center.branch}-${center.email}`}>
                <p className="kicker">Service center</p>
                {center.name && <h3>{center.name}</h3>}
                <dl>
                  {center.branch && (
                    <div>
                      <dt>Branch</dt>
                      <dd>{center.branch}</dd>
                    </div>
                  )}
                  {center.phone && (
                    <div>
                      <dt>Contact number</dt>
                      <dd>
                        <a href={phoneHref(center.phone)}>{center.phone}</a>
                      </dd>
                    </div>
                  )}
                  {center.email && (
                    <div>
                      <dt>Email</dt>
                      <dd>
                        <a href={`mailto:${center.email}`}>{center.email}</a>
                      </dd>
                    </div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="service-qr" aria-labelledby="service-qr-title">
        <div className="service-qr-panel">
          <div>
            <h2 id="service-qr-title" className="service-section-title">
              {service.qrTitle}
            </h2>
            {service.qrNote.trim() && <p className="service-qr-note">{service.qrNote}</p>}
          </div>
          {qrLink ? (
            <a href={qrLink} target="_blank" rel="noreferrer" className="service-qr-link" aria-label="Open service center on Facebook">
              <figure className="service-qr-code">
                <img src={qrSrc} alt="QR code for the service center Facebook page" loading="lazy" decoding="async" />
              </figure>
            </a>
          ) : (
            <figure className="service-qr-code">
              <img src={qrSrc} alt="QR code for the service center Facebook page" loading="lazy" decoding="async" />
            </figure>
          )}
        </div>
      </section>
    </main>
  );
}