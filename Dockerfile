# Packages the binaries that scripts/package.sh left in release/, so the image and the
# release archives contain the same build.
FROM --platform=$BUILDPLATFORM alpine:3.25 AS package
ARG TARGETARCH
COPY release/pomment-go_*_linux_${TARGETARCH}.tar.gz /package.tar.gz
RUN mkdir /package && tar -xzf /package.tar.gz -C /package --strip-components=1

FROM alpine:3.25
RUN apk add --no-cache su-exec
COPY --from=package /package/pomment-go /usr/local/bin/
COPY --from=package /package/example /example
COPY --chmod=755 scripts/docker-entrypoint.sh /usr/local/bin/
WORKDIR /data
EXPOSE 8080
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["start"]
