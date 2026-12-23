import {
  BubbleChatIcon, Calendar03Icon, CallIcon, ContractsIcon, CreditCardIcon, DiscordIcon, DropboxIcon, Facebook02Icon, FigmaIcon, GithubIcon, GoogleDriveIcon, GoogleSheetIcon,
  InstagramIcon, Invoice01Icon, Linkedin02Icon, Mail01Icon, MessengerIcon, MicrosoftTeamsIcon, Notion01Icon, PaypalIcon, ReceiptDollarIcon, ShopifyIcon, SlackIcon,
  SmsCodeIcon, StripeIcon, TelegramIcon, TiktokIcon, TrelloIcon, ViberIcon, WechatIcon, WhatsappIcon, YoutubeIcon, ZoomIcon,
} from "@hugeicons/core-free-icons";
import { iconTiles, type AdIcon } from "@/lib/generate/ad-icons";
import { contrast, luminance } from "@/lib/generate/kit-shape";
import { safeGradient } from "@/lib/generate/paint";
import type { AdColors } from "@/lib/generate/types";

type IconPaths = readonly (readonly [string, Readonly<Record<string, string | number>>])[];

const ART: Record<AdIcon, IconPaths> = {
  whatsapp: WhatsappIcon, messenger: MessengerIcon, instagram: InstagramIcon, facebook: Facebook02Icon, telegram: TelegramIcon, viber: ViberIcon, wechat: WechatIcon,
  slack: SlackIcon, teams: MicrosoftTeamsIcon, discord: DiscordIcon, linkedin: Linkedin02Icon, tiktok: TiktokIcon, youtube: YoutubeIcon, zoom: ZoomIcon,
  notion: Notion01Icon, figma: FigmaIcon, github: GithubIcon, trello: TrelloIcon, dropbox: DropboxIcon, drive: GoogleDriveIcon, sheets: GoogleSheetIcon,
  shopify: ShopifyIcon, stripe: StripeIcon, paypal: PaypalIcon, email: Mail01Icon, phone: CallIcon, sms: SmsCodeIcon, chat: BubbleChatIcon,
  calendar: Calendar03Icon, invoice: Invoice01Icon, expense: ReceiptDollarIcon, payment: CreditCardIcon, contract: ContractsIcon,
};

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function svg(paths: IconPaths): string {
  const parts = paths.map(([tag, { key: _key, ...attrs }]) => `<${tag} ${Object.entries({ ...attrs, strokeWidth: 1.6 }).map(([name, value]) => `${kebab(name)}="${value}"`).join(" ")}/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" width="50%" height="50%" aria-hidden="true">${parts.join("")}</svg>`;
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * White tiles with the icons on the brand's color: its gradient where its site has one, or its text color when the brand color is
 * close to white. Comes as markup, so the card, the editor and the exported file draw the same thing. Sizes follow the box it is
 * put in, which needs `container-type: size` and `position`.
 */
export function iconPicture(icons: AdIcon[], colors: AdColors): { background: string; markup: string } {
  const gradient = safeGradient(colors.ground);
  const brand = [gradient ? colors.groundBase : null, colors.accent].find((color) => color && HEX.test(color)) ?? "#111216";
  const base = [brand, colors.fg].find((color) => HEX.test(color) && luminance(color) < 0.8) ?? "#111216";
  const ink = contrast(base, "#ffffff") >= 3 ? base : "#111216";
  const markup = iconTiles(icons).map(({ icon, x, y, size, turn }) => {
    const side = `min(${Math.round(size * 46)}cqmin, ${Math.round(size * 36)}cqw)`;
    return `<span style="position:absolute;left:${x}%;top:${y}%;width:${side};height:${side};transform:translate(-50%,-50%) rotate(${turn}deg);display:grid;place-items:center;border-radius:24%;background:#fff;color:${ink};box-shadow:0 1cqmin 4cqmin rgba(0,0,0,0.16)">${svg(ART[icon])}</span>`;
  }).join("");
  return { background: gradient && base === brand ? `${gradient}, ${base}` : base, markup };
}
