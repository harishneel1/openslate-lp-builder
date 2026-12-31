import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { useBranding, useFavicon } from './data/branding'
import PreviewPage from './screens/PreviewPage.jsx'
import ContractEditorTab from './screens/ContractEditorTab.jsx'
import ProfilePage from './screens/ProfilePage.jsx'
import BookingPage from './screens/BookingPage.jsx'
import CheckoutPage from './screens/CheckoutPage.jsx'
import ContractCheckoutPage from './screens/ContractCheckoutPage.jsx'
import ContractDonePage from './screens/ContractDonePage.jsx'
import AcademyCoursesPage from './screens/AcademyCoursesPage.jsx'
import CourseLandingPage from './screens/CourseLandingPage.jsx'
import BookedPage from './screens/BookedPage.jsx'
import ManageBookingPage from './screens/ManageBookingPage.jsx'
import PageNotFound from './screens/PageNotFound.jsx'
import ZoomMeetingPage from './screens/ZoomMeetingPage.jsx'
import JoinMeetingPage from './screens/JoinMeetingPage.jsx'
import RefundDetailsPage from './screens/RefundDetailsPage.jsx'
import PlansPage from './screens/PlansPage.jsx'
import InvoicePage from './screens/InvoicePage.jsx'
import PlanInvoicePage from './screens/PlanInvoicePage.jsx'
import MetaSignupMock from './screens/MetaSignupMock.jsx'
import CoachLogin from './screens/CoachLogin.jsx'
import CoachSignup from './screens/CoachSignup.jsx'
import { DASHBOARD_URL, SIGNUP_PATH } from './data/coachLogin'
import PendingDeletionPage from './screens/PendingDeletionPage.jsx'
import { useCoachAccount } from './data/coachAccount'
import { useMember } from './data/team'
import { accountHandle, savedHandle } from './data/myPage'
import { getMockProfile } from './data/mockProfile'
import { isMyCall } from './data/myProfile'
import { seriesBySlug } from './data/webinar'
import { readCheckoutPath } from './data/contractCheckout'
import { readCourseLandingPath } from './data/courses'
import { readJoinPath } from './data/team'
import { loadSaved } from './utils/storage'

// /web/checkout/<contract id> → that contract's checkout, where people sign up and pay
//   (ContractCheckoutPage; data/contractCheckout.js). Built from the contract's id, so
//   renaming it never breaks the link.
//   &region=IN, EU or ELSE shows the price someone there sees, &fail=1 fails the first payment.
//   /web/checkout/<contract id>/done?order=<id> → after they pay (ContractDonePage). For a
//   course's own contract, it has Start learning, which signs them in and opens the course.
//   Checked before creator handles: "web" can't be a handle (myPage.js).
// /web/course/<course id> → that course's landing page (CourseLandingPage), the link a coach
//   shares to sell a course. Public, no sign-in; only published courses show. Buy now goes to
//   its contract's checkout. ?preview=1 is the coach's Preview (drafts too); &region= as above.
// ?mock=course-example → the example course's landing page: Meera's sample yoga course
//   (data/exampleCourse.js), to show what a finished landing page looks like. &embed=1 is
//   the guide beside the course editor's Landing page and Pricing (courseAnnotations.js).
// / (nothing after it) → the landing page (public/landing-final.html). On Netlify,
//   public/_redirects serves it right at /; running locally, Root sends you there.
//   Addresses with ?mock=, ?preview=, ?go= etc. still open here as before.
// /dashboard → the dashboard (App), behind the log in (CoachGate)
// /login → the coach's log in (CoachLogin; data/coachLogin.js), where the landing page's
//   "Log in" goes. Already logged in: straight to the dashboard.
// /<SIGNUP_PATH> (e.g. /register) → the coach's sign-up (CoachSignup), at a hidden
//   address sent after a demo call (data/coachLogin.js). /signup is page not found.
// /web/team/join/<member id> → an old team invite's link. There are no invites now
//   (data/team.js): it goes to the academy sign-in (/web/courses), where members sign in
//   with their number.
// /web/courses → the academy's Courses page, what students see (AcademyCoursesPage).
//   "View as student" on the Courses page opens it. /web/community → its Community tab
//   (CommunityPage): the student's next live class.
// ?go=<seriesId> → a webinar's shared link: the landing page of whichever of its runs
//   is current (on now, else the soonest to come, else the latest over; data/webinar.js).
//   Stays the same when it's run again. Any run's id works here too.
// ?preview=<funnelId> → full-screen preview of that funnel's landing page (new tab).
// Add &page=thank-you for its thank you page.
// ?mock=create-service → a new contract, in its own tab (ContractEditorTab).
//   Add &service=<id> to change that contract instead.
// ?mock=profile → the creator's public profile page. Add &state=calls-only, new or single,
//   or &source=mine for the creator's own page from their setup answers.
// ?mock=book&service=<id> → a call's booking page. Optional: &state= (as above),
//   &slots=busy or none (mockAvailability.js), &tz=Europe/London (try another time zone).
// ?mock=checkout&service=<id>&time=<UTC instant>&tz=<zone> → checkout (from Continue).
//   Add &taken=1 to see the time having just been taken, &hold=20 to see a 20-second hold run out,
//   or &fail=1 to see the first payment fail.
// &questions=example on checkout shows the example questions (the questions step's preview).
// &preview=1&draft=1 on checkout shows a call still being made (the contract step's preview).
// ?mock=booked → the confirmation page (checkout's Pay goes here with the booking's details;
//   &booking=<id> for the creator's own calls, the booking checkout saved).
// ?mock=manage&booking=<id>&action=cancel or reschedule → the student's side, behind the
//   links in their confirmation email. Leave out action to offer both; &tz=<zone> for another clock.
//   &booking=sample&service=<call id> → a made-up booking of that call, to try the page
//   without changing a real one (the WhatsApp preview's Manage booking button).
// ?mock=zoom&webinar=<id> → that webinar's Zoom meeting (a mock room). The meeting button
//   on the Webinars tab opens it: Join meeting, Start webinar or Live now · Rejoin.
//   ?mock=zoom&batch=<id> → a live class's meeting (Join as host on the class's page).
//   ?mock=zoom&booking=<id> → a 1:1 video call's own meeting (Join call on its booking).
// /join/call/<booking id>, /join/webinar/<session id>?person=<id>, /join/class/<batch id>?name=<name>
//   → the students' way into those meetings (JoinMeetingPage): no login, a name is enough.
// &today=YYYY-MM-DD on any address → Live classes pretend it's that date (utils/testClock.js).
// ?mock=refund&webinar=<session id>&person=<person id> → one person's refund (a placeholder
//   for now). The "Refunded ₹…" badge in a session's Manage people opens it in a new tab.
// ?mock=invoice&order=<order id> → one payment's invoice in the coach's name, to save as a
//   PDF (Sales → Transactions → ⋯ → Download invoice)
// ?mock=plan-invoice&id=<invoice id> → our invoice to the coach for a plan payment
//   (Settings → Plan & billing → Download)
// ?mock=meta-signup → a stand-in for Meta's WhatsApp signup window (MetaSignupMock.jsx).
//   Connect WhatsApp in Settings → WhatsApp opens it as a popup; opened on its own,
//   it can be clicked through but connects nothing.
// ?mock=plans → the plans page, where Upgrade plan goes (Cloud Storage, "Ready to
//   join?"): a placeholder until plans are decided. Opens in a new tab.
// /<webinar slug> (e.g. localhost:5173/fix-the-vasthu-mistakes) → that webinar's shared
//   link, as ?go= above: its current session's landing page. Checked after creator
//   handles (handles can't have hyphens, and new slugs skip the account's handle).
// /<handle> (e.g. localhost:5173/harishneel) → that creator's page: the one made
//   in setup (saved in this browser), or Meera's at /meerajoshi. Unknown → not found.
// /<handle>/<offering id> (e.g. /harishneel/my-call) → that offering's booking page,
//   the link "Copy link" gives on each call card. Works before there's a page too,
//   under the account's link (accountHandle in myPage.js). Add &tz= as for ?mock=book.
// Anything else → the Page Builder.
const params = new URLSearchParams(window.location.search)
const previewId = params.get('preview')
const goId = params.get('go')
// &page=signup for its sign-up page, &page=thank-you for its thank you page
const previewPage = ['thank-you', 'signup'].includes(params.get('page')) ? params.get('page') : 'landing'
const mock = params.get('mock')
// The parts of the address after the domain: 'harishneel' and 'my-call' in /harishneel/my-call
const segments = window.location.pathname.split('/').filter(Boolean)
const handle = segments[0]?.toLowerCase() ?? null
const offeringId = segments[1] ? decodeURIComponent(segments[1]) : null
// /web/checkout/<contract id>(/done): a contract's own checkout
const contractCheckout = readCheckoutPath(window.location.pathname)
// /web/course/<course id>: a course's landing page
const courseLanding = readCourseLandingPath(window.location.pathname)
// /web/team/join/<member id>: a team invite
const teamJoin = readJoinPath(window.location.pathname)

function Root() {
  // A student's way into a meeting (no login): /join/call/<booking>,
  // /join/webinar/<session>?person=<id>, /join/class/<batch>?name=<name>
  if (segments[0] === 'join' && segments.length === 3) {
    return <JoinMeetingPage kind={segments[1]} id={decodeURIComponent(segments[2])} params={params} />
  }
  // The dashboard, unless another page was asked for (?mock=, ?preview= or ?go=).
  // Previews and links inside the dashboard add those to the address they're on.
  if (segments.length === 1 && handle === 'dashboard' && !mock && previewId === null && goId === null) return <CoachGate />
  if (segments.length === 1 && handle === 'login') return <CoachGate login />
  if (segments.length === 1 && segments[0] === SIGNUP_PATH) return <CoachSignup />
  if (teamJoin) {
    window.location.replace('/web/courses')
    return null
  }
  if (courseLanding) {
    return <CourseLandingPage courseId={courseLanding} preview={params.get('preview') === '1'} region={params.get('region')} />
  }
  if (segments[0] === 'web' && ['courses', 'account', 'community'].includes(segments[1])) return <AcademyCoursesPage />
  if (contractCheckout) {
    return contractCheckout.done ? (
      <ContractDonePage contractId={contractCheckout.contractId} orderId={params.get('order')} />
    ) : (
      <ContractCheckoutPage
        contractId={contractCheckout.contractId}
        region={params.get('region')}
        fail={params.get('fail') === '1'}
      />
    )
  }
  // A creator's page address, unless a ?mock= screen was asked for
  if (handle && !mock && previewId === null && goId === null) {
    // Their account's link: the one picked in setup, or their name until then
    const mine = handle === accountHandle()
    if (!mine && handle !== getMockProfile().creator.handle) {
      // Not a creator: maybe a webinar's link
      const saved = loadSaved().funnels
      const series = !offeringId && Array.isArray(saved) ? seriesBySlug(handle, saved) : null
      if (series) return <PreviewPage linkId={series} />
      return <PageNotFound handle={handle} />
    }
    // One offering's own link. It only opens under the handle it belongs to,
    // so /someoneelse/my-call doesn't show this creator's call. Their calls
    // work on their own, like Calendly events, page or no page.
    if (offeringId) {
      if (mine !== isMyCall(offeringId)) return <PageNotFound handle={handle} />
      return <BookingPage serviceId={offeringId} timeZone={params.get('tz')} />
    }
    // The page itself only exists once they've picked its link in setup
    if (mine && !savedHandle()) return <PageNotFound handle={handle} />
    return mine ? <ProfilePage source="mine" /> : <ProfilePage />
  }
  if (mock === 'course-example') return <CourseLandingPage example embed={params.get('embed') === '1'} />
  if (mock === 'zoom')
    return <ZoomMeetingPage webinarId={params.get('webinar')} batchId={params.get('batch')} bookingId={params.get('booking')} />
  if (mock === 'plans') return <PlansPage />
  if (mock === 'meta-signup') return <MetaSignupMock />
  // One payment's invoice, from Sales → Transactions' Download invoice
  if (mock === 'invoice') return <InvoicePage orderId={params.get('order')} />
  // Our invoice to the coach, from Settings → Plan & billing's Download
  if (mock === 'plan-invoice') return <PlanInvoicePage invoiceId={params.get('id')} />
  if (mock === 'refund') return <RefundDetailsPage webinarId={params.get('webinar')} personId={params.get('person')} />
  if (mock === 'create-service') return <ContractEditorTab serviceId={params.get('service')} />
  if (mock === 'profile')
    return <ProfilePage state={params.get('state')} source={params.get('source')} live={params.get('live') === '1'} />
  if (mock === 'book')
    return (
      <BookingPage
        serviceId={params.get('service')}
        state={params.get('state')}
        slots={params.get('slots')}
        timeZone={params.get('tz')}
        draft={params.get('draft') === '1'}
      />
    )
  if (mock === 'checkout')
    return (
      <CheckoutPage
        serviceId={params.get('service')}
        time={params.get('time')}
        state={params.get('state')}
        slots={params.get('slots')}
        timeZone={params.get('tz')}
        taken={params.get('taken')}
        hold={params.get('hold')}
        preview={params.get('preview')}
        draft={params.get('draft') === '1'}
        fail={params.get('fail')}
        exampleQuestions={params.get('questions') === 'example'}
      />
    )
  if (mock === 'manage')
    return (
      <ManageBookingPage
        bookingId={params.get('booking')}
        action={params.get('action')}
        timeZone={params.get('tz')}
        serviceId={params.get('service')}
      />
    )
  if (mock === 'booked')
    return (
      <BookedPage
        serviceId={params.get('service')}
        time={params.get('time')}
        timeZone={params.get('tz')}
        state={params.get('state')}
        name={params.get('name')}
        email={params.get('email')}
        phone={params.get('phone')}
        bookingId={params.get('booking')}
      />
    )
  if (goId !== null) return <PreviewPage linkId={goId} />
  if (previewId !== null) return <PreviewPage funnelId={previewId} page={previewPage} />
  // The site's home: the landing page (on Netlify, _redirects serves it before
  // this app loads; locally, go there). Old links with ?edit= etc. open the dashboard.
  if (segments.length === 0 && !window.location.search) {
    window.location.replace(`/lp.html${window.location.hash}`)
    return null
  }
  return <CoachGate />
}

// The dashboard's door. Signed out: the log in (/login). A deletion
// pending: only the Cancel deletion screen (PendingDeletionPage). A team
// member signed in (data/team.js): the dashboard, as them; they sign in
// at the academy, not here. Otherwise the dashboard (App).
// login: this is /login itself
function CoachGate({ login = false }) {
  const account = useCoachAccount()
  const member = useMember()
  const signedIn = !account.signedOut || Boolean(member)
  if (login) {
    if (signedIn) {
      window.location.replace(DASHBOARD_URL)
      return null
    }
    return <CoachLogin />
  }
  if (!signedIn) {
    window.location.replace('/login')
    return null
  }
  if (!member && account.deletion) return <PendingDeletionPage deleteOn={account.deletion.deleteOn} signedOut={false} />
  return <App />
}

// Every page students see shows the coach's favicon in the browser tab,
// once their branding's saved (Settings → Branding). The dashboard (App)
// sets its own, in AppLayout.jsx.
function Shell() {
  const page = Root()
  const brand = useBranding()
  useFavicon(page && page.type !== CoachGate && brand.saved ? brand.favicon || brand.logo : null)
  return page
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
)