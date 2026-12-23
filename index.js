/**
 * @format
 */

import React from 'react';
import { AppRegistry } from 'react-native';
import App from './App';
import ErrorBoundary from './src/components/ErrorBoundary';
import { installCrashReporting, reportError } from './src/lib/report';
import { name as appName } from './app.json';

installCrashReporting();

const Root = () => <ErrorBoundary onError={e => reportError(e, 'screen')}><App /></ErrorBoundary>;

AppRegistry.registerComponent(appName, () => Root);
