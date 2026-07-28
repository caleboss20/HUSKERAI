package com.huskerai.backend.khaya;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class AssistantReplyServiceTest {

  private final AssistantReplyService service = new AssistantReplyService();

  @Test
  void answersHowToGetCompanyToBuyHusks() {
    String reply =
        service.reply("How do I get a company to buy my cocoa pod husks?");
    assertTrue(reply.toLowerCase().contains("market"));
    assertTrue(reply.toLowerCase().contains("scan") || reply.toLowerCase().contains("grade"));
    assertTrue(reply.toLowerCase().contains("ofi") || reply.toLowerCase().contains("buyer"));
    assertFalse(reply.toLowerCase().contains("i can help with husk scanning"));
  }

  @Test
  void answersBiocharBuyers() {
    String reply = service.reply("Who buys husks for biochar?");
    assertTrue(reply.toLowerCase().contains("biochar"));
    assertTrue(reply.toLowerCase().contains("ofi") || reply.toLowerCase().contains("koa"));
  }

  @Test
  void repliesAboutGrading() {
    String reply = service.reply("How do I check the grade of my husks?");
    assertTrue(reply.toLowerCase().contains("grade"));
  }
}
