import { Config } from "@remotion/cli/config";

// 1080x1920 縦型・30fps。品質重視の書き出し設定
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setCodec("h264");
Config.setCrf(16);
Config.setPixelFormat("yuv420p");

// 既にインストール済みのChromeを使う場合は環境変数 REMOTION_BROWSER にパスを入れる
if (process.env.REMOTION_BROWSER) {
  Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
}
