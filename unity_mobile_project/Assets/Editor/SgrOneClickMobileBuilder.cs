#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using SteelGearRogue.Core;
using SteelGearRogue.Mobile;

namespace SteelGearRogue.EditorTools
{
    /// <summary>
    /// 1-Click & Headless Batch CLI Mobile Builder for Steel Gear Rogue.
    /// Menus:
    ///   - SteelGearRogue > 1. Configure Mobile PlayerSettings (Android ARM64 / iOS)
    ///   - SteelGearRogue > 2. Generate/Open Mobile Main Scene
    ///   - SteelGearRogue > 3. Build Android APK (Builds/SteelGearRogue.apk)
    ///   - SteelGearRogue > 4. Build iOS Xcode Project (Builds/iOS_Xcode)
    /// </summary>
    public static class SgrOneClickMobileBuilder
    {
        private const string MainScenePath = "Assets/Scenes/SteelGearRogue_MobileMain.unity";
        private const string BundleId = "com.steelgear.rogue";

        [MenuItem("SteelGearRogue/1. Configure Mobile PlayerSettings (Android ARM64 & iOS)")]
        public static void ConfigureMobileSettings()
        {
            PlayerSettings.companyName = "SteelGearCommand";
            PlayerSettings.productName = "Steel Gear Rogue";
            PlayerSettings.bundleVersion = "1.6.0";
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToLandscapeLeft = true;
            PlayerSettings.allowedAutorotateToLandscapeRight = true;
            PlayerSettings.allowedAutorotateToPortrait = false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;

            // Android ARM64 IL2CPP High-Performance Configuration
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android, BundleId);
            PlayerSettings.SetScriptingBackend(BuildTargetGroup.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel24;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevelAuto;

            // iOS ARM64 Xcode Configuration
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.iOS, BundleId);
            PlayerSettings.SetScriptingBackend(BuildTargetGroup.iOS, ScriptingImplementation.IL2CPP);
            PlayerSettings.iOS.targetOSVersionString = "14.0";
            PlayerSettings.iOS.requiresFullScreen = true;

            AssetDatabase.SaveAssets();
            Debug.Log("[SteelGearRogue] Mobile PlayerSettings configured (Android ARM64 IL2CPP + iOS 14+ Landscape).");
        }

        [MenuItem("SteelGearRogue/2. Generate or Open Mobile Main Scene")]
        public static string EnsureMobileMainScene()
        {
            Directory.CreateDirectory("Assets/Scenes");
            if (!File.Exists(MainScenePath))
            {
                Scene scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
                var host = new GameObject("SGR_MobileRuntimeHost");
                host.AddComponent<SgrZeroGcPoolAndBatchManager>();
                host.AddComponent<GameSpeedAndRunManager>();
                host.AddComponent<SgrMobileRuntimeBootstrap>();
                EditorSceneManager.SaveScene(scene, MainScenePath);
            }

            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(MainScenePath, true)
            };
            AssetDatabase.SaveAssets();
            return MainScenePath;
        }

        [MenuItem("SteelGearRogue/3. Build Android APK (Builds/SteelGearRogue.apk)")]
        public static void BuildAndroidApkMenu()
        {
            BuildAndroidApkInternal(false);
        }

        [MenuItem("SteelGearRogue/4. Build iOS Xcode Project (Builds/iOS_Xcode)")]
        public static void BuildIosXcodeMenu()
        {
            BuildIosXcodeInternal(false);
        }

        // Batch CLI Entrypoint: Unity -batchmode -quit -projectPath ... -executeMethod SteelGearRogue.EditorTools.SgrOneClickMobileBuilder.BuildAndroidApkBatch
        public static void BuildAndroidApkBatch()
        {
            BuildAndroidApkInternal(true);
        }

        // Batch CLI Entrypoint: Unity -batchmode -quit -projectPath ... -executeMethod SteelGearRogue.EditorTools.SgrOneClickMobileBuilder.BuildIosXcodeBatch
        public static void BuildIosXcodeBatch()
        {
            BuildIosXcodeInternal(true);
        }

        private static void BuildAndroidApkInternal(bool quitOnFail)
        {
            ConfigureMobileSettings();
            string scenePath = EnsureMobileMainScene();
            Directory.CreateDirectory("Builds");
            string apkPath = Path.GetFullPath("Builds/SteelGearRogue.apk");

            EditorUserBuildSettings.buildAppBundle = false;
            var opts = new BuildPlayerOptions
            {
                scenes = new[] { scenePath },
                locationPathName = apkPath,
                target = BuildTarget.Android,
                options = BuildOptions.CompressWithLz4HC
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            if (report.summary.result == BuildResult.Succeeded)
            {
                Debug.Log($"[SteelGearRogue] Android APK built: {apkPath} ({report.summary.totalSize / (1024 * 1024)} MB)");
            }
            else
            {
                Debug.LogError($"[SteelGearRogue] Android APK build failed: {report.summary.result}");
                if (quitOnFail) EditorApplication.Exit(1);
            }
        }

        private static void BuildIosXcodeInternal(bool quitOnFail)
        {
            ConfigureMobileSettings();
            string scenePath = EnsureMobileMainScene();
            string xcodeDir = Path.GetFullPath("Builds/iOS_Xcode");
            Directory.CreateDirectory(xcodeDir);

            var opts = new BuildPlayerOptions
            {
                scenes = new[] { scenePath },
                locationPathName = xcodeDir,
                target = BuildTarget.iOS,
                options = BuildOptions.CompressWithLz4HC
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            if (report.summary.result == BuildResult.Succeeded)
            {
                Debug.Log($"[SteelGearRogue] iOS Xcode project generated at: {xcodeDir}");
            }
            else
            {
                Debug.LogError($"[SteelGearRogue] iOS Xcode build failed: {report.summary.result}");
                if (quitOnFail) EditorApplication.Exit(1);
            }
        }
    }
}
#endif
