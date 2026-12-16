# CloudFront — signed URLs/cookies and key management

Private media bucket content is served **only** through CloudFront with **signed
URLs/cookies**. The distribution requires signing through a **trusted key group**;
without a valid signature CloudFront returns 403. The backend
(data-ingestion-service) signs with the private key (`CLOUDFRONT_PRIVATE_KEY`)
and the `CLOUDFRONT_KEY_PAIR_ID` pair.

## Current resources (development account)

| Resource | Value |
|---|---|
| Distribution | `E2337PYTXLLPM5` (`d28k7ccorihbdw.cloudfront.net`) |
| Public key | `fas-signing-key` → id **`KRWDDTK41C2EQ`** (= `CLOUDFRONT_KEY_PAIR_ID`) |
| Key group | `fas-key-group` → id `ea68451d-8b7d-4724-942e-40c1005e191f` |
| Origin | private media bucket via OAC |

The `CLOUDFRONT_KEY_PAIR_ID` in the secret/env must match the id of the public key
that is **inside the key group** configured as the distribution's
`TrustedKeyGroups`. The corresponding private key lives in Secrets Manager
(`fas/development` → `CLOUDFRONT_PRIVATE_KEY`, PEM with escaped `\n`). The private
key is **never** committed.

## How it was created (reference)

```bash
# 1. RSA 2048 key pair (the private key never leaves here / Secrets Manager)
openssl genrsa -out private_key.pem 2048
openssl rsa -pubout -in private_key.pem -out public_key.pem

# 2. Upload the PUBLIC key to CloudFront
aws cloudfront create-public-key --profile fasdev \
  --public-key-config CallerReference=fas-signing-key-1,Name=fas-signing-key,EncodedKey="$(cat public_key.pem)"

# 3. Create the key group with that public key
aws cloudfront create-key-group --profile fasdev \
  --key-group-config 'Name=fas-key-group,Items=["<PUBLIC_KEY_ID>"]'

# 4. The distribution references the key group in the cache behavior's TrustedKeyGroups.
```

## Key rotation (without downtime)

CloudFront allows multiple public keys in a key group at once, enabling an
overlapping rotation **without interrupting** in-flight signatures:

1. **Generate** a new RSA pair (as above) and upload the new public key:
   `aws cloudfront create-public-key ... Name=fas-signing-key-<date>`.
2. **Add** the new public key to the `fas-key-group` key group **alongside the
   current one** (the key group ends up with 2 keys). This is done with
   `update-key-group` passing the current `IfMatch` (ETag) and the list with both
   ids. While both are in the group, CloudFront accepts signatures from either.
3. **Deploy** the backend with the new private key + new
   `CLOUDFRONT_KEY_PAIR_ID` (update them in Secrets Manager `fas/development`).
   From this point onward, new signatures use the new key.
4. **Wait** for URLs/cookies signed with the old key to expire (according to the
   signing TTL used by the backend; typically minutes/hours).
5. **Remove** the old public key from the key group (`update-key-group` leaving only
   the new one) and **delete** the old public key (`delete-public-key`).

Recommended policy: **annual rotation** or immediate rotation if the private key is
suspected of being compromised. Since the private key lives in Secrets Manager, an
emergency rotation = generate a new pair + steps 1–5.

### Rotation commands

```bash
# Upload new public key
aws cloudfront create-public-key --profile fasdev \
  --public-key-config CallerReference=fas-signing-key-$(date +%Y%m%d),Name=fas-signing-key-$(date +%Y%m%d),EncodedKey="$(cat public_key_new.pem)"

# Add both to the key group (requires the current ETag via get-key-group)
aws cloudfront get-key-group --id ea68451d-8b7d-4724-942e-40c1005e191f --profile fasdev   # -> ETag
aws cloudfront update-key-group --profile fasdev \
  --id ea68451d-8b7d-4724-942e-40c1005e191f --if-match <ETag> \
  --key-group-config 'Name=fas-key-group,Items=["<NEW_PUBLIC_KEY_ID>","KRWDDTK41C2EQ"]'

# ... deploy the backend with the new private key + KEY_PAIR_ID ...
# ... wait for old signatures to expire ...

# Remove the old key from the group and delete it
aws cloudfront update-key-group --profile fasdev \
  --id ea68451d-8b7d-4724-942e-40c1005e191f --if-match <ETag2> \
  --key-group-config 'Name=fas-key-group,Items=["<NEW_PUBLIC_KEY_ID>"]'
aws cloudfront delete-public-key --id KRWDDTK41C2EQ --if-match <ETag3> --profile fasdev
```

> Important: `update-key-group` and `delete-public-key` require the `IfMatch`
> (ETag) returned by the immediately preceding `get-*` call. Never remove the old
> key from the group before all signatures issued with it have expired, or you
> will break ongoing playback/download.
