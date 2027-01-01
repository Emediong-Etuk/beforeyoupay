import Link from "next/link";

const STEPS = [
  ["Search", "Enter the seller's name. Add their username or website if you have it, because names are often shared."],
  ["Review evidence", "Read the posts we found, good and bad, with dates, links and how sure we are that each one is about this seller."],
  ["Decide", "Open the original posts, weigh them up and make your own choice about paying."],
] as const;

export default function Home() {
  return (
    <>
      <section className="max-w-4xl pt-4 sm:pt-10">
        <h1 className="text-[2.75rem] sm:text-7xl">Check the evidence before you send the money.</h1>
        <p className="mt-6 max-w-[54ch] text-xl text-soft">See what people have posted on X and Reddit about an online seller: late deliveries, refund disputes, fakes, and orders that went well.</p>
        <form action="/search" className="mt-9 flex max-w-2xl flex-col gap-3 rounded-2xl border border-line bg-card p-3 shadow-[0_10px_30px_-18px_rgb(22_32_27/0.35)] sm:flex-row" data-tour="landing-search">
          <label htmlFor="name" className="sr-only">Seller or business name</label>
          <input id="name" name="name" required minLength={2} maxLength={80} autoComplete="off" placeholder="Seller or business name" className="field border-transparent text-lg sm:flex-1" />
          <button className="btn-primary min-h-12 text-lg">Check this seller</button>
        </form>
        <p className="mt-4 text-base text-soft">Free, with no account and no crypto wallet.</p>
      </section>

      <section aria-labelledby="steps" className="mt-20 border-t border-line pt-10" data-tour="steps">
        <h2 id="steps" className="text-3xl">How a check works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title}>
              <h3 className="text-xl"><span className="text-accent">{i + 1}.</span> {title}</h3>
              <p className="mt-2 text-soft">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="limits" className="mt-20 grid gap-10 border-t border-line pt-10 md:grid-cols-[1fr_1.4fr]">
        <h2 id="limits" className="text-3xl">What a report can and can&apos;t tell you</h2>
        <div className="space-y-4">
          <p>A report collects public posts. It does not check whether they are true, and it never labels a seller as a scammer. There is no score, because a number would suggest more certainty than posts can give.</p>
          <p>Finding no complaints is not a sign of safety. Many buyers never post, and we only see posts from X and Reddit that match the search.</p>
          <p>Reports are visible only in the browser that made them unless you share the link. We don&apos;t store the usernames of people whose posts we show. <Link className="link" href="/methodology">How it works</Link> explains the rules, and <Link className="link" href="/privacy">Privacy</Link> covers what we keep.</p>
        </div>
      </section>
    </>
  );
}
