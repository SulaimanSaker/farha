import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import type { Said } from '../../farfoor/state';
import { ProductCard } from '../shop/product-card';

const BUBBLE = 'max-w-[85%] rounded-3xl px-4 py-3 leading-relaxed';
const FROM_SHOPPER = `${BUBBLE} bg-grape self-end rounded-ee-md text-white`;
const FROM_FARFOOR = `${BUBBLE} self-start rounded-es-md bg-white`;

/**
 * Farfoor's greeting, then the conversation, oldest first. Every text is plain text: the
 * model's words are never read as HTML or links. Gifts link to their pages.
 */
export function ConversationView({
  conversation,
  thinking,
  locale,
  text,
}: {
  conversation: Said[];
  thinking: boolean;
  locale: Locale;
  text: Dictionary;
}) {
  return (
    <section
      aria-labelledby="conversation"
      className="bg-sunny flex flex-col gap-4 rounded-[2rem] p-4 sm:p-6"
    >
      <h2 id="conversation" className="sr-only">
        {text.farfoorConversation}
      </h2>
      <p className={FROM_FARFOOR}>{text.farfoorIntro}</p>
      {conversation.length > 0 && (
        <ol className="flex flex-col gap-4">
          {conversation.map((said, index) => (
            <li key={index} className="flex flex-col gap-3">
              <p className={said.from === 'shopper' ? FROM_SHOPPER : FROM_FARFOOR}>
                <span className="sr-only">
                  {said.from === 'shopper' ? text.farfoorYou : text.farfoorSaid}{' '}
                </span>
                {/* Either language may be typed on either page. */}
                <span dir="auto">{said.text}</span>
              </p>
              {said.gifts.length > 0 && (
                <ul
                  aria-label={text.farfoorGifts}
                  className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                >
                  {said.gifts.map((gift) => (
                    <ProductCard
                      key={gift.slug}
                      product={gift}
                      locale={locale}
                      text={text}
                      heading="h3"
                    />
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
      {/* Announced by the form's status line, so not twice. */}
      {thinking && (
        <p aria-hidden="true" className={`${FROM_FARFOOR} motion-safe:animate-pulse`}>
          {text.farfoorThinking}
        </p>
      )}
    </section>
  );
}
