// Nunito, one rounded family in four weights. Keep it light: hierarchy comes from size first, then weight.
// Each weight is its own file, so pick a family here and never set fontWeight or fontStyle.
// The files live in android/app/src/main/res/font and are registered in MainApplication.kt. On iOS these names only resolve
// once the .ttf files are added to the Xcode target and Info.plist (UIAppFonts); until then iOS uses the system font.
export const Typography = {
  light: 'nunito_light',
  fontFamilyRegular: 'nunito_regular',
  fontFamilyMedium: 'nunito_medium',
  fontFamilyBold: 'nunito_semibold',
};
