import { Link } from "react-router-dom";
import { Photo } from "../components/ui/Photo";
import { buttonClasses } from "../components/ui/buttonClasses";
import { usePublicSettings } from "../features/shop/queries";
import { photos } from "../lib/photos";

const ABOUT_IMAGE_URL = "https://i.pinimg.com/1200x/6d/94/78/6d9478b8b8f8efe89330174a07385cad.jpg";
const FOUNDER_IMAGE_URL = "https://i.pinimg.com/1200x/0e/f1/11/0ef11133a072eb537f74ec6b9114b586.jpg";

export default function About() {
  const { data: settings } = usePublicSettings();
  const city = settings?.business.city ?? "Benin City";
  const holdHours = settings?.orderHoldHours ?? 24;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_16rem]">
        <div>
          <h1 className="text-4xl">About VSS Hair</h1>
          <p className="mt-3 max-w-prose text-lg">
            VSS Hair is a premier hair brand and beauty studio based in {city}, offering luxury hair extensions, custom wigs, and professional bridal and beauty styling. Whether you are shopping for everyday bundles or preparing for the biggest day of your life, we bring together quality hair and personalized artistry to make you look and feel effortless.
          </p>
        </div>
        <Photo
          {...photos.about}
          src={ABOUT_IMAGE_URL || photos.about.src}
          shape="circle"
          rings={2}
          className="mx-auto w-48 md:w-full"
        />
      </div>

      <section aria-labelledby="story-title" className="mt-12">
        <h2 id="story-title" className="text-3xl">Our story</h2>
        <div className="mt-3 max-w-prose border-l-4 border-gold-deep pl-4">
          <p>
            Hi, my name is Victory, the founder and lead stylist behind VSS Hair. My journey in the beauty industry started over 15 years ago right here in {city}, fueled by a simple passion: helping women feel undeniably confident when they step out the door. What began as styling friends and family from a small setup has grown into a trusted beauty destination. Over the years, I’ve dedicated myself to sourcing authentic, long-lasting hair and mastering techniques that protect your natural hair while delivering a flawless finish. Looking back, I am most proud of the trust my clients place in me especially seeing a bride light up when she looks in the mirror for the first time on her wedding day.
          </p>
          <p className="mt-3">
            I love working with everyone from brides-to-be wanting a timeless, stress-free glam experience to busy professionals and everyday women who simply want reliable, head-turning hair that fits seamlessly into their routines.
          </p>
        </div>
      </section>

      <div className="mt-8 flex justify-center">
        <Photo
          src={FOUNDER_IMAGE_URL}
          alt="Victory, founder and lead stylist of VSS Hair"
          width={600}
          height={600}
          shape="circle"
          rings={2}
          className="w-48 sm:w-56"
        />
      </div>

      <section aria-labelledby="how-title" className="mt-12">
        <h2 id="how-title" className="text-3xl">How we work</h2>
        <p className="mt-3 max-w-prose">
          We keep our shopping and booking process personal, transparent, and straightforward:
        </p>
        <ul className="mt-3 max-w-prose list-disc space-y-3 pl-5">
          <li>
            <strong>Browse and Select:</strong> Explore our hair collections or service menu right here on the site and pick out the exact bundles, wigs, or beauty appointments you want.
          </li>
          <li>
            <strong>Connect Directly on WhatsApp:</strong> Once you make your selection, your order or booking summary is sent straight to me on WhatsApp. There are no automated bots you get to chat with me directly to confirm availability, ask questions, or customize your request.
          </li>
          <li>
            <strong>Direct Bank Transfer:</strong> After we confirm your items or appointment slot, I will share our official business account details so you can complete your payment via bank transfer. For your security and convenience, this website never collects or stores your card or payment information.
          </li>
          <li>
            <strong>{holdHours}-Hour Reservation Hold:</strong> To keep things fair for all our clients, unpaid hair orders and appointment slots are held temporarily before being released back to the public.{" "}
            {settings ? `Right now that is ${settings.orderHoldHours} hours for orders.` : "Currently, all hair orders are held for 24 hours awaiting payment confirmation."}
          </li>
        </ul>
      </section>

      <section aria-labelledby="why-title" className="mt-12">
        <h2 id="why-title" className="text-3xl">Why shop &amp; book with us</h2>
        <ul className="mt-3 max-w-prose list-disc space-y-3 pl-5">
          <li>
            <strong>100% Authentic Quality:</strong> Every bundle and wig is carefully inspected for fullness, softness, and longevity so you get true value for your money.
          </li>
          <li>
            <strong>Tailored Bridal &amp; Event Glam:</strong> From traditional weddings to white weddings and special occasions, we offer calm, punctual, and detail-oriented styling across {city}.
          </li>
          <li>
            <strong>Personal Attention:</strong> By handling orders directly via WhatsApp, we make sure you get the exact texture, length, or styling look you envisioned before you pay.
          </li>
        </ul>
      </section>

      <div className="mt-10 flex flex-wrap gap-4">
        <Link to="/shop" className={buttonClasses({ size: "lg" })}>
          Shop hair
        </Link>
        <Link to="/services" className={buttonClasses({ variant: "secondary", size: "lg" })}>
          See services
        </Link>
      </div>
    </div>
  );
}