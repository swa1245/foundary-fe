import { Link } from "react-router-dom";
import LegalDoc from "./LegalDoc";

export default function LegalTermsPage() {
  return (
    <LegalDoc title="Terms of Use" updated="14 August 2026">
      <p>
        These Terms govern use of File Free Foundary, provided by MSG Technologies.
        By signing in, you agree to them. A signed contract with your organisation
        (if any) prevails over these Terms for that engagement.
      </p>

      <h2>The service</h2>
      <p>
        File Free Foundary is a workspace for foundry production, quality, and
        related records. You may use it only for lawful business purposes of your
        organisation and only with a valid account.
      </p>

      <h2>Your organisation’s data</h2>
      <p>
        Data entered by your organisation remains theirs. They are responsible for
        accuracy and for having a lawful basis under the DPDP Act, 2023 to collect
        and share personal data in this product. MSG hosts and processes that data
        to provide the service.
      </p>

      <h2>Accounts</h2>
      <p>
        Keep your login confidential. Do not share credentials or attempt
        unauthorised access. Tell your administrator if you suspect misuse.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Do not disrupt the service, upload unlawful content, or use the product for
        anything other than your organisation’s authorised work.
      </p>

      <h2>Privacy</h2>
      <p>
        How we handle personal data is described in our{" "}
        <Link to="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Contact</h2>
      <p>
        <a href="mailto:support@msgtechnologies.com">support@msgtechnologies.com</a>
      </p>
    </LegalDoc>
  );
}
