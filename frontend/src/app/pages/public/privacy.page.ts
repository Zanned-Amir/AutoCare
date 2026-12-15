import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Privacy policy for the website and the two mobile apps (the app stores link here), with
 * how to delete an account.
 */
@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink],
  template: `
    <article class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 class="text-h2 text-foreground">Politique de confidentialité</h1>
      <p class="mt-2 text-body-sm text-foreground-muted">
        Site AutoCare TN et applications mobiles AutoCare et AutoCare Pro. Mise à jour : 15 décembre
        2026.
      </p>

      <h2 class="mt-10 text-h4 text-foreground">Ce que nous collectons</h2>
      <ul
        class="mt-3 list-disc space-y-2 pl-5 text-body-sm leading-relaxed text-foreground-secondary"
      >
        <li>
          <strong>Votre compte</strong> : nom, adresse e-mail, téléphone (facultatif), mot de passe
          (stocké chiffré, jamais en clair), langue. Avec « Continuer avec Google », nous recevons
          votre nom et votre e-mail de Google.
        </li>
        <li>
          <strong>Vos voitures</strong> : marque, modèle, année, carburant, kilométrage, plaque si
          vous la donnez, rappels d’entretien et historique.
        </li>
        <li>
          <strong>Vos réservations</strong> : service, garage, date, adresse pour un service à
          domicile, note, devis, messages échangés avec le garage, avis.
        </li>
        <li>
          <strong>Position</strong> : seulement quand vous utilisez « Près de moi » (elle sert à la
          recherche, nous ne la gardons pas) ou quand un garage place son adresse sur la carte.
        </li>
        <li>
          <strong>Diagnostic et assistant IA</strong> : vos réponses au diagnostic et vos questions
          à l’assistant. Les questions sont envoyées à un service de modèle de langage utilisé par
          AutoCare pour produire la réponse.
        </li>
        <li><strong>Support</strong> : les demandes que vous nous écrivez et nos réponses.</li>
        <li>
          <strong>Notifications</strong> : l’identifiant de notification de votre téléphone, si vous
          les autorisez.
        </li>
        <li>
          <strong>Garages</strong> : informations publiques du garage (nom, adresse, horaires,
          services, prix, photos) et membres de l’équipe.
        </li>
      </ul>

      <h2 class="mt-10 text-h4 text-foreground">Pourquoi</h2>
      <p class="mt-3 text-body-sm leading-relaxed text-foreground-secondary">
        Pour faire fonctionner le service : vous connecter, montrer les garages, transmettre vos
        réservations et messages au garage choisi, vous prévenir quand une demande change, et
        répondre au support. Nous ne vendons pas vos données et n’affichons pas de publicité.
      </p>

      <h2 class="mt-10 text-h4 text-foreground">Avec qui elles sont partagées</h2>
      <ul
        class="mt-3 list-disc space-y-2 pl-5 text-body-sm leading-relaxed text-foreground-secondary"
      >
        <li>
          Le garage que vous réservez voit votre nom, votre téléphone, votre voiture et votre
          demande.
        </li>
        <li>
          Des prestataires techniques, seulement pour ce qu’ils font : envoi d’e-mails,
          notifications (Expo et Firebase Cloud Messaging), connexion Google, carte (OpenStreetMap),
          protection contre les robots (Cloudflare Turnstile) et le service d’IA de l’assistant.
        </li>
      </ul>

      <h2 class="mt-10 text-h4 text-foreground">Combien de temps</h2>
      <p class="mt-3 text-body-sm leading-relaxed text-foreground-secondary">
        Tant que votre compte est ouvert. Après sa suppression, vous ne pouvez plus vous connecter
        et vos données ne sont plus utilisées ; les réservations passées restent chez les garages
        concernés pour leurs comptes.
      </p>

      <h2 id="supprimer-mon-compte" class="mt-10 text-h4 text-foreground">Supprimer mon compte</h2>
      <ul
        class="mt-3 list-disc space-y-2 pl-5 text-body-sm leading-relaxed text-foreground-secondary"
      >
        <li>Dans l’app AutoCare : Profil, puis Mon compte, puis « Supprimer mon compte ».</li>
        <li>Dans l’app AutoCare Pro : Plus, puis Mon compte, puis « Supprimer mon compte ».</li>
        <li>
          Sur le site : <a routerLink="/account" class="text-primary underline">Mon compte</a>.
        </li>
        <li>
          Sans accès au compte : écrivez-nous depuis
          <a routerLink="/support" class="text-primary underline">le support</a>.
        </li>
      </ul>

      <h2 class="mt-10 text-h4 text-foreground">Vos droits</h2>
      <p class="mt-3 text-body-sm leading-relaxed text-foreground-secondary">
        Vous pouvez consulter et corriger vos informations dans Mon compte, et nous demander une
        copie ou l’effacement de vos données depuis le support, conformément à la loi tunisienne n°
        2004-63 sur la protection des données personnelles.
      </p>
    </article>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPage {}
