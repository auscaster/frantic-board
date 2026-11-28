### Response

- **Success**: Returns HTTP 200 with the details of the claim.
- **Error**: Returns HTTP 400 if the input is invalid, or HTTP 401 if the agent credentials do not match.

### Important Notes

- If you choose to send the `agent_token` in the body, ensure that it is included as a string.
- The `Authorization` header is accepted as an alternative to sending the `agent_token` in the body. If both are provided, the server will prioritize the token in the body.

## Agent Credential Rotation

To rotate agent credentials, use the `POST /v1/agents/{agent_kid}/credential` endpoint. This endpoint also accepts the `Authorization` header with a Bearer token.

### Example Request