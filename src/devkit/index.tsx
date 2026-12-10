import type { ComponentType } from "react";
import type { Locale } from "../i18n";
import { Base32Tool, Base64Tool, BinaryTextTool, DataUriTool, QueryStringTool, UrlEncoderTool } from "./encodingTools";
import { HashTool, JwtTool, PasswordTool, UuidTool } from "./securityTools";
import { CronTool, TimestampTool, TimezoneTool } from "./timeTools";
import { CurlTool, HeadersTool, HttpStatusTool, MimeTool, UserAgentTool } from "./webTools";
import { ChmodTool, ColorContrastTool, DownloadTimeTool, NumberBaseTool, PxRemTool, SubnetTool } from "./numericTools";

/** Live, purpose-built UIs for developer tools (keyed by tool kind). Kinds listed here bypass the generic textarea workbench. */
export const polishedTools: Record<string, ComponentType<{ locale: Locale }>> = {
  base64: Base64Tool,
  base32: Base32Tool,
  binarytext: BinaryTextTool,
  datauri: DataUriTool,
  url: UrlEncoderTool,
  querystring: QueryStringTool,
  jwt: JwtTool,
  hash: HashTool,
  uuid: UuidTool,
  password: PasswordTool,
  timestamp: TimestampTool,
  timezone: TimezoneTool,
  cron: CronTool,
  curl: CurlTool,
  headers: HeadersTool,
  httpstatus: HttpStatusTool,
  mime: MimeTool,
  useragent: UserAgentTool,
  numberbase: NumberBaseTool,
  subnet: SubnetTool,
  chmod: ChmodTool,
  color: ColorContrastTool,
  pxrem: PxRemTool,
  downloadtime: DownloadTimeTool,
};
