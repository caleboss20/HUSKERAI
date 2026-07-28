package com.huskerai.backend.khaya;

import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * Domain replies for cocoa pod husk (CPH) valorisation — selling, grading, drying, and end uses.
 * Voice path: Khaya translates farmer speech (Twi/Hausa/…) → English → this service → translate back.
 */
@Service
public class AssistantReplyService {

  public String reply(String userText) {
    String q = normalize(userText);

    if (q.isBlank()) {
      return welcome();
    }
    if (isGreeting(q)) {
      return welcome();
    }
    if (asksHowToSell(q) || asksFindBuyer(q) || asksCompanyBuy(q)) {
      return howToSellToCompany();
    }
    if (asksMarketOrPrice(q)) {
      return marketAndPrice();
    }
    if (asksPrepareForSale(q) || asksDry(q)) {
      return prepareHusksForSale();
    }
    if (asksGradeOrScan(q)) {
      return gradeAndScan();
    }
    if (asksBiochar(q)) {
      return biochar();
    }
    if (asksFeed(q)) {
      return animalFeed();
    }
    if (asksPotashOrSoap(q)) {
      return potashAndSoap();
    }
    if (asksCompost(q)) {
      return compost();
    }
    if (asksWhatCanHusksBecome(q) || asksValorization(q)) {
      return valorizationOverview();
    }
    if (asksContactOrWhatsapp(q)) {
      return howToContactBuyer();
    }

    return defaultHelp();
  }

  private static String normalize(String userText) {
    if (userText == null) {
      return "";
    }
    return userText.toLowerCase(Locale.ROOT).trim();
  }

  private static boolean isGreeting(String q) {
    return containsAny(
        q,
        "hello",
        "hi ",
        "hi,",
        "hey",
        "akwaaba",
        "maakye",
        "good morning",
        "good evening",
        "sannu",
        "ina kwana");
  }

  private static boolean asksHowToSell(String q) {
    return containsAny(
        q,
        "how do i sell",
        "how to sell",
        "sell my husk",
        "sell husk",
        "sell my cocoa",
        "want to sell",
        "i want to sell",
        "selling husk",
        "sell the husk");
  }

  private static boolean asksFindBuyer(String q) {
    return containsAny(
        q,
        "find a buyer",
        "find buyer",
        "who will buy",
        "who buys",
        "who can buy",
        "get a buyer",
        "get buyers",
        "buyers near",
        "market for my",
        "marketplace");
  }

  private static boolean asksCompanyBuy(String q) {
    return (containsAny(q, "company", "mill", "factory", "manufacturer", "ofi", "koa", "buyer")
            && containsAny(q, "buy", "purchase", "take", "collect"))
        || containsAny(
            q,
            "get a company",
            "company to buy",
            "companies that buy",
            "company buy my",
            "who buys husk",
            "husk buyer");
  }

  private static boolean asksMarketOrPrice(String q) {
    return containsAny(
        q, "price", "how much", "market rate", "offer", "ghs", "cedi", "payment", "pay me");
  }

  private static boolean asksPrepareForSale(String q) {
    return containsAny(
        q,
        "prepare",
        "ready to sell",
        "before i sell",
        "what should i do before",
        "bag my husk",
        "package");
  }

  private static boolean asksDry(String q) {
    return containsAny(q, "dry", "drying", "moisture", "wet", "mold", "mould", "rain");
  }

  private static boolean asksGradeOrScan(String q) {
    return containsAny(
        q, "scan", "grade", "grade a", "grade b", "grade c", "quality", "check my husk", "photo");
  }

  private static boolean asksBiochar(String q) {
    return containsAny(q, "biochar", "charcoal", "carbon", "pyrolysis", "soil carbon");
  }

  private static boolean asksFeed(String q) {
    return containsAny(q, "feed", "animal", "livestock", "poultry", "pig", "sheep", "goat", "cow");
  }

  private static boolean asksPotashOrSoap(String q) {
    return containsAny(q, "potash", "ash", "black soap", "soap", "cosmetic", "skincare", "cleaner");
  }

  private static boolean asksCompost(String q) {
    return containsAny(q, "compost", "fertilizer", "fertiliser", "manure", "soil");
  }

  private static boolean asksWhatCanHusksBecome(String q) {
    return containsAny(
        q,
        "what can",
        "what do i do with",
        "uses for",
        "use husk",
        "valorisation",
        "valorization",
        "upcycle",
        "waste");
  }

  private static boolean asksValorization(String q) {
    return containsAny(q, "cocoa pod husk", "cocoa husk", "pod husk", "cph");
  }

  private static boolean asksContactOrWhatsapp(String q) {
    return containsAny(q, "whatsapp", "call", "phone", "contact", "number");
  }

  private static boolean containsAny(String q, String... needles) {
    for (String needle : needles) {
      if (q.contains(needle)) {
        return true;
      }
    }
    return false;
  }

  private static String welcome() {
    return "Akwaaba. I am HuskerAI, your cocoa pod husk helper. "
        + "Ask me how to sell husks to a company, how to dry and grade them, "
        + "or what buyers use husks for — biochar, feed, potash, soap, or compost.";
  }

  private static String howToSellToCompany() {
    return "To get a company to buy your cocoa pod husks on HuskerAI: "
        + "1) Dry the husks well and remove moldy pieces. "
        + "2) Open Scan and photograph your pile to get Grade A, B, or C. "
        + "3) Open Market — you will see real Ghana buyers such as ofi (biochar), "
        + "Koa Impact, Asaase Pa, Organic Potash Corporation, MorePlex, Carboneers, "
        + "and CRIG-linked buyers. "
        + "4) Open a buyer profile, compare their offer per bag, then tap Sell or Message "
        + "to send a sale request with your grade, bags, and location. "
        + "5) When they accept, call or WhatsApp them from the order to arrange pickup. "
        + "Clean, dry Grade A/B husks sell faster for biochar and feed; Grade C still works for compost.";
  }

  private static String howToContactBuyer() {
    return "After you send a sale request from Market, open Orders. "
        + "When a manufacturer accepts, use Call or WhatsApp on that order to arrange pickup. "
        + "You can also open the buyer profile first and message them before listing. "
        + "Always confirm bag count, grade, price per bag, and meeting place before you travel.";
  }

  private static String marketAndPrice() {
    return "Buyer offers on HuskerAI are shown per bag and change by company and use. "
        + "Biochar and pulp partners often pay more for clean dry Grade A/B husks. "
        + "Potash and cosmetics buyers may accept ash or mixed grades. "
        + "Open Market, sort by nearby or verified buyers, and compare offer versus market rate "
        + "before you accept. Tip: scan first so your listing shows a real grade.";
  }

  private static String prepareHusksForSale() {
    return "Prepare cocoa pod husks before selling: "
        + "Spread them in a thin layer in sun or airy shade. Turn daily until they feel dry and light. "
        + "Remove moldy, muddy, or very rotten pieces — buyers reject wet piles. "
        + "Keep husks off bare soil if you can. Bag when dry, note your region and bag count, "
        + "then scan and list on Market. Wet husks lose weight and price.";
  }

  private static String gradeAndScan() {
    return "HuskerAI grades cocoa pod husks A, B, or C from a photo. "
        + "Grade A: cleaner, drier, better for biochar and higher offers. "
        + "Grade B: good for animal feed mixes after drying and grinding. "
        + "Grade C: best for compost or ash/potash pathways. "
        + "Tap Scan, photograph the pile in good light, then use that grade when you Sell on Market.";
  }

  private static String biochar() {
    return "Many Ghana partners turn cocoa pod husks into biochar for soil and carbon projects — "
        + "including ofi in Dankwa, Koa Impact, Asaase Pa, and Carboneers with atmosfair. "
        + "They want dry husks. Dry well, scan for Grade A or B, then open Market and filter biochar buyers. "
        + "Send a sale request with bags and location so they can plan collection.";
  }

  private static String animalFeed() {
    return "Dried cocoa pod husks can enter livestock feed after proper processing. "
        + "CRIG-style guidance: keep inclusion modest — poultry low, pigs medium, sheep higher — "
        + "and never feed moldy husks. Grade B is the usual feed path. Dry thoroughly, grind if asked, "
        + "then list on Market for feed-focused manufacturers.";
  }

  private static String potashAndSoap() {
    return "Burned cocoa husk ash is used for potash and traditional black soap / cleaners. "
        + "Companies like Organic Potash Corporation and MorePlex work in this space. "
        + "If you sell ash, keep it dry and clean. If you sell raw husks for potash, dry them first. "
        + "Open Market and look for potash or cosmetics buyers, then message with quantity and location.";
  }

  private static String compost() {
    return "Grade C or leftover husks still have value as compost and soil amendment. "
        + "Pile husks with other farm waste, keep moist but not waterlogged, and turn the heap. "
        + "You can use compost on your farm or list Grade C husks on Market for compost buyers. "
        + "Do not mix plastic or chemical waste into compost sold to others.";
  }

  private static String valorizationOverview() {
    return "Cocoa pod husks are not just waste. In Ghana they become: "
        + "biochar for soil and carbon; animal feed after drying; potash and black soap from ash; "
        + "cosmetics and cleaners; and compost. "
        + "HuskerAI helps you scan grade, match the right buyer in Market, and request a sale. "
        + "Ask me: how do I get a company to buy my husks? — and I will walk you through the steps.";
  }

  private static String defaultHelp() {
    return "I help Ghana cocoa farmers valorise pod husks. "
        + "Try asking: How do I get a company to buy my husks? "
        + "How do I dry husks for sale? What is Grade A? "
        + "Who buys husks for biochar? Or open Market to see buyers near you.";
  }
}
