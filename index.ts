import { registerRootComponent } from "expo";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import App from "./App";
import { widgetTaskHandler } from "./src/widgets";
// Defines the daily backup background task (must load before the app registers it).
import "./src/application/backgroundBackup";

registerRootComponent(App);
// Android home-screen widgets render in the background through this handler.
registerWidgetTaskHandler(widgetTaskHandler);
