import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { XpelLockup, XpelTile } from '@/components/brand/logo'

export const metadata = {
  title: 'Privacy policy — Xtend',
  description: 'What information the Xtend app and website collect, why, and your rights.',
}

/** Shown on the page; change it here when the policy changes. */
const UPDATED = '14 December 2026'

/**
 * The privacy policy for the Xtend website and phone apps: public (no
 * sign-in), linked from the sign-in and download pages, and the Privacy
 * Policy URL given to Apple and Google.
 *
 *   PRIVACY_EMAIL  optional: where privacy questions go
 *                  (default ops@xpelbeauty.ng)
 */
export default function PrivacyPage() {
  const email = process.env.PRIVACY_EMAIL || 'ops@xpelbeauty.ng'
  const mail = (
    <a href={`mailto:${email}`} className="font-semibold text-brand hover:underline">
      {email}
    </a>
  )

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="bg-brand px-6 pb-24 pt-14 text-white safe-top">
        <div className="mx-auto w-full max-w-3xl">
          <XpelTile />
          <h1 className="mt-6 text-[2rem] font-extrabold leading-tight tracking-tight sm:text-[2.5rem]">
            Privacy policy
          </h1>
          <p className="mt-2 max-w-md text-[0.9375rem] leading-relaxed text-white/85">
            What Xtend collects, why, who can see it and how long it is kept.
          </p>
        </div>
      </div>

      <div className="-mt-12 flex-1 rounded-t-[2rem] bg-background px-4 pb-12 pt-6 sm:px-6">
        <article className="surface mx-auto w-full max-w-3xl space-y-7 p-5 text-[0.9375rem] leading-relaxed sm:p-8">
          <p className="text-sm text-muted-foreground">Last updated {UPDATED}</p>

          <Section title="Who we are">
            <p>
              Xtend is the work app of Xpel Beauty (Nigeria) for its field staff: merchandisers,
              marketers, supervisors and the office. It runs as a website and as apps for Android
              and iPhone. Xpel Beauty is responsible for the information described here. Questions
              about your information go to {mail}.
            </p>
            <p>
              Xtend is for people who work with Xpel Beauty. Accounts are created by the company;
              there is no public sign-up, and Xtend is not meant for children.
            </p>
          </Section>

          <Section title="What we collect">
            <List
              items={[
                [
                  'Your account',
                  'Your name, email address or phone number, role, team, assigned stores and, if you add one, a profile photo. Passwords are stored only in scrambled (hashed) form.',
                ],
                [
                  'Location',
                  'Your precise location when you clock in or out and check in or out of a store, and, while you are clocked in, your location from time to time, including when the app is in the background or closed. Location is not collected when you are not on shift.',
                ],
                [
                  'Photos',
                  'The photos you take when you clock in or out and check in or out of a store (a selfie showing your face), and photos you add to reports. See “Face photos” below.',
                ],
                [
                  'Work records',
                  'Clock-in and clock-out times, store visits, stock counts, reports, requests, excuses and messages you send in Xtend.',
                ],
                [
                  'Phone and app information',
                  'Your phone model, operating system, app version, a notification token so we can send you notifications, whether location and notifications are switched on, and technical signals used to keep attendance records accurate and prevent misuse.',
                ],
                [
                  'Activity',
                  'When you sign in and out and open the app, so you and the office can see your account was used as expected.',
                ],
                [
                  'Questions to the help assistant',
                  'If you use the in-app help assistant, the questions you type and its answers.',
                ],
              ]}
            />
            <p>
              Xtend does not use advertising, does not track you across other apps or websites, and
              does not sell your information.
            </p>
          </Section>

          <Section title="Face photos">
            <p>
              When you clock in or out, or check in or out of a store, Xtend asks you to take a
              selfie. Apart from a profile photo you choose to add, this is the only face data Xtend collects: the photo itself.
            </p>
            <List
              items={[
                [
                  'What it is used for',
                  'To show that you were at work when you clocked in or visited a store. Your supervisor and the company’s administrators can look at it with your attendance record.',
                ],
                [
                  'Automatic photo check',
                  'When the photo is taken, it is sent to an AI service provider (Anthropic) to check that it is clear and shows a real person, so a blurred or unusable photo can be retaken. It only answers whether the photo is usable; it does not identify who you are.',
                ],
                [
                  'No face recognition',
                  'Xtend does not use face recognition, does not create a face template, faceprint or any other biometric measurement from your photo, and does not compare your face with other photos.',
                ],
                [
                  'Face ID',
                  'If you choose to sign in with Face ID on an iPhone, your face is checked by the iPhone itself. Xtend never receives or stores any Face ID data; it is only told whether the check passed.',
                ],
                [
                  'Where it is stored',
                  'In Xtend’s own storage with your attendance record. It is not shared with anyone else, not used for advertising and not used to train AI models.',
                ],
                ['How long it is kept', 'Deleted automatically after 14 days.'],
              ]}
            />
          </Section>

          <Section title="Why we use it">
            <List
              items={[
                ['To run your workday', 'Clocking in and out, store visits, counts, reports and messages.'],
                [
                  'To confirm attendance',
                  'Your location and photos confirm that you were at your assigned store during your shift, and form the company’s attendance records.',
                ],
                ['To keep you informed', 'Notifications about shifts, counts, reminders and messages from your supervisor.'],
                ['To keep Xtend safe and working', 'Security, preventing misuse, fixing problems and keeping accurate records.'],
              ]}
            />
            <p>
              We use this information because it is needed for your work with Xpel Beauty and for
              the company&apos;s legitimate interest in accurate attendance and field records, and,
              for location and notifications, with the permissions you give on your phone.
            </p>
          </Section>

          <Section title="Who can see it">
            <p>
              Your supervisor can see the information for their own team; the company&apos;s
              administrators can see all of it. We do not share it with anyone else except the
              service providers that run Xtend for us, under agreements that let them use it only to
              provide their service:
            </p>
            <List
              items={[
                ['Hosting and database', 'The servers and database that store Xtend’s data.'],
                ['Maps', 'Google Maps and OpenStreetMap, to turn a location into a store name or address.'],
                ['Notifications', 'Google (Firebase) for Android and Apple for iPhone, to deliver notifications.'],
                ['AI service provider', 'Anthropic, which receives the questions typed into the help assistant to produce an answer, and the clock-in and store visit photos to check that they are clear (see “Face photos”). It processes them only to give that answer and does not use them to train its models.'],
              ]}
            />
            <p>
              We may also share information when the law requires it. Some of these providers store
              data outside Nigeria; we use them only with appropriate safeguards.
            </p>
          </Section>

          <Section title="How long we keep it">
            <List
              items={[
                ['Clock-in and store visit photos', 'Deleted automatically after 14 days.'],
                ['Sign-in and app activity', 'Deleted after 180 days.'],
                [
                  'Attendance, locations and work records',
                  'Kept while you work with Xpel Beauty and afterwards only as long as needed for employment, legal and accounting purposes, then deleted.',
                ],
              ]}
            />
          </Section>

          <Section title="Your choices and rights">
            <p>
              You can turn off location, camera and notification permissions in your phone&apos;s
              settings at any time. Some parts of Xtend, such as clocking in, need them to work.
            </p>
            <p>
              Under the Nigeria Data Protection Act 2023 you can ask to see the information we hold
              about you, ask us to correct it, object to how we use it, or ask for it to be deleted
              when we no longer need to keep it. Write to {mail}. You can also complain to the
              Nigeria Data Protection Commission.
            </p>
          </Section>

          <Section title="Security">
            <p>
              Information travels encrypted (HTTPS), access is limited by role, and changes made by
              the office are logged. No system is perfectly secure, so tell us at {mail} if you think
              your account has been misused.
            </p>
          </Section>

          <Section title="Changes">
            <p>
              We will update this page when this policy changes, and change the date at the top.
              Important changes will also be announced in Xtend.
            </p>
          </Section>
        </article>

        <section className="mx-auto mt-8 flex w-full max-w-3xl flex-col items-center gap-3 text-center">
          <Link href="/" className="text-sm font-semibold text-brand hover:underline">
            Open Xtend <ArrowRight className="inline h-4 w-4 align-[-3px]" />
          </Link>
          <XpelLockup width={120} className="mt-2 opacity-90" />
        </section>
      </div>
    </main>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-extrabold leading-tight">{title}</h2>
      {children}
    </section>
  )
}

function List({ items }: { items: [string, string][] }) {
  return (
    <ul className="space-y-2.5">
      {items.map(([head, body]) => (
        <li key={head} className="flex gap-3">
          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
          <span>
            <span className="font-bold">{head}.</span> {body}
          </span>
        </li>
      ))}
    </ul>
  )
}
