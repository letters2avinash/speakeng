/**
 * Marks the page when it is running inside the SpeakEng app from Google Play.
 *
 * Google Play's payments policy does not allow the app to sell digital plans through
 * Cashfree or to point learners to another way to pay. So inside the Play app,
 * anything marked data-web-only (plans, checkout, seat booking) is hidden, and
 * anything marked data-app-only (a short note) is shown instead.
 *
 * The app opens /?source=twa, or Android reports an android-app:// referrer.
 * The flag is kept in sessionStorage, which the app's tab does not share with Chrome,
 * so the website in a normal browser tab is not affected.
 */
const SCRIPT = `(function(){try{var k="speakeng_android_app";var q=new URLSearchParams(location.search).get("source");var r=document.referrer||"";if(q==="twa"||r.indexOf("android-app://")===0){sessionStorage.setItem(k,"1")}if(sessionStorage.getItem(k)==="1"){document.documentElement.classList.add("in-android-app")}}catch(e){}})();`;

export function AndroidAppMode() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
