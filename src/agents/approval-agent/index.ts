// Github repo: https://github.com/rblalock/ai-tinkerers-miami-sept-2025

import type { AgentContext, AgentRequest, AgentResponse } from "@agentuity/sdk";
import OpenAI from "openai";

const client = new OpenAI();

export default async function Agent(
  req: AgentRequest,
  resp: AgentResponse,
  ctx: AgentContext,
) {
  try {
    ctx.logger.info(`Content Type: ${req.data.contentType}`)

    let userMessage: string;
    if (req.data.contentType === 'message/rfc822') {
      const email = await req.data.email();
      const title = email.subject();
      const textBody = email.text();
      userMessage = `${title}\n\n${textBody}`;
    } else {
      userMessage = await req.data.text();
    }

    // Can get all sorts of things:
    // email.headers()
    // email.messageId()
    // email.to()
    // email.fromEmail()
    // email.attachments()
    // etc. ref. https://agentuity.dev/SDKs/javascript/api-reference#email-processing

    // We hard code these policies for now, in a real agent you'd do a tool call or two to get the policies, 
    // approved vendors, etc.
    const expensePolicy = 'Not to exceed $3000';
    const approvedVenders = 'ACME, Agentuity';
    const systemMessage = `
      You're an approval assistant agent. Your job is to determine if an expense can be approved.
      The approved vendors are ${approvedVenders}.
      The expense policy is: ${expensePolicy}.
      Only expenses that meet the policy and are from approved vendors can be approved.

      Only respond with "APPROVED" or "DENIED" and a brief reason why.
    `;

    // Make the LLM call
    const ai = await client.responses.create({
      model: 'gpt-5-mini',
      input: [
        { role: "system", content: systemMessage, type: "message" },
        { role: "user",   content: userMessage,   type: "message" }
      ]
    });
    const verdict = ai.output_text?.trim();
    
    if (req.data.contentType === 'message/rfc822' && verdict) {
      const email = await req.data.email();
      await email.sendReply(req, ctx, {
        subject: "Re: Your expense approval",
        text: `We reviewed your expense request:\n${verdict}\n\n--- Original Message ---\n${userMessage}`,
        html: `<p>We reviewed your expense request:</p> <p>${verdict}</p><hr><p><strong>--- Original Message ---</strong></p><pre>${userMessage}</pre>`,
      });
    }
   
    ctx.logger.info("Reply sent", verdict);
    
    return resp.text(verdict);
  } catch (error) {
    ctx.logger.error("Error running agent:", error);

    return resp.text("Sorry, there was an error processing your request.");
  }
}
