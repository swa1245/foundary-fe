import { Link } from "react-router-dom";
import LegalDoc from "./LegalDoc";

export default function LegalPrivacyPage() {
  return (
    <LegalDoc title="Privacy Policy" updated="14 August 2026">
      <p>
        MSG Technologies (“we”) provides File Free Foundary. This policy explains
        how we handle personal data in this product, in line with India’s Digital
        Personal Data Protection Act, 2023 (DPDP Act).
      </p>

      <h2>Who is responsible</h2>
      <p>
        Your organisation is the <strong>Data Fiduciary</strong> for records it
        enters (employees, vendors, quality and production data). MSG processes
        that data as a <strong>processor</strong> to run the software. MSG is the
        Data Fiduciary only for account, login, billing, and support data we need
        to operate the service.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Login details: name, email, organisation, role</li>
        <li>Usage needed to provide the product (sessions, security logs)</li>
        <li>Data your organisation stores in File Free Foundary</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        We use personal data only to authenticate users, provide the product,
        support your organisation, keep the system secure, and meet legal duties.
        We do not sell personal data.
      </p>

      <h2>Your rights (DPDP)</h2>
      <p>
        You may ask for access, correction, or erasure of personal data we hold
        about you, withdraw consent where processing is based on consent, and
        raise a grievance. For data your organisation entered, contact your
        organisation first — they control that data. You can also write to us.
      </p>

      <h2>Contact</h2>
      <p>
        Grievances:{" "}
        <a href="mailto:support@msgtechnologies.com">support@msgtechnologies.com</a>
        . See also our <Link to="/terms">Terms of Use</Link>.
      </p>
    </LegalDoc>
  );
}
