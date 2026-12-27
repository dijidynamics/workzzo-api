const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD
  }
});

const sendVerificationEmail = async (
  email,
  verificationLink
) => {
  await transporter.sendMail({
    from: `"WorkZzo" <${process.env.SMTP_USER}>`,
    to: email,

    subject: "WorkZzo - Verify Your Email",

    text: `
Welcome to WorkZzo!

Thank you for registering your organization.

Please click the link below to verify your email address:

${verificationLink}

After opening the link, click Verify My Email
to activate your account.

If you did not create a WorkZzo account,
please ignore this email.

WorkZzo
Assign. Track. Complete.
Diji Dynamics
    `,

    html: `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 500px;
        margin: auto;
        padding: 25px;
        border: 1px solid #dddddd;
        border-radius: 12px;
        color: #222222;
      ">

        <h1 style="color: #2563eb;">
          WorkZzo
        </h1>

        <p style="color: #666666;">
          Assign. Track. Complete.
        </p>

        <hr>

        <h2>Verify Your Email</h2>

        <p>Hello,</p>

        <p>
          Thank you for registering your
          organization with WorkZzo.
        </p>

        <p>
          Please click the button below to
          verify your email address.
        </p>

        <div style="
          text-align: center;
          margin: 30px 0;
        ">
          <a href="${verificationLink}"
             style="
               background-color: #2563eb;
               color: #ffffff;
               padding: 14px 28px;
               text-decoration: none;
               border-radius: 8px;
               font-weight: bold;
               display: inline-block;
             ">
            Verify My Email
          </a>
        </div>

        <p style="font-size: 14px;">
          After opening the link, click
          <strong>Verify My Email</strong>
          to activate your account.
        </p>

        <p style="font-size: 13px; color: #666666;">
          If you did not create a WorkZzo
          account, please ignore this email.
        </p>

        <hr>

        <p style="
          color: #888888;
          font-size: 12px;
          text-align: center;
        ">
          WorkZzo | Diji Dynamics
        </p>

      </div>
    `
  });
};

module.exports = {
  transporter,
  sendVerificationEmail
};