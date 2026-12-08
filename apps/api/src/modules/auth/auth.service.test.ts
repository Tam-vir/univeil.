import { expect, spyOn, test } from "bun:test";
import { EmailVerificationTokenModel } from "../../models/email-verification-token.model";
import { UserModel } from "../../models/user.model";
import { resendVerification } from "./auth.service";

test("resend does not issue a token for an email without an active unverified account", async () => {
  const email = "unknown@example.edu";
  const findUser = spyOn(UserModel, "findOne").mockImplementation(
    (() => Promise.resolve(null)) as never,
  );
  const deleteTokens = spyOn(EmailVerificationTokenModel, "deleteMany");
  const createToken = spyOn(EmailVerificationTokenModel, "create");

  try {
    await resendVerification({ email });

    expect(findUser).toHaveBeenCalledWith({
      email,
      emailVerifiedAt: null,
      status: "active",
    });
    expect(deleteTokens).not.toHaveBeenCalled();
    expect(createToken).not.toHaveBeenCalled();
  } finally {
    findUser.mockRestore();
    deleteTokens.mockRestore();
    createToken.mockRestore();
  }
});
