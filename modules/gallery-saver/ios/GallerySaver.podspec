Pod::Spec.new do |s|
  s.name           = 'GallerySaver'
  s.version        = '1.0.0'
  s.summary        = 'Adds one picture to the photo library'
  s.description    = 'Adds one picture made by the app to the photo library, with add-only access.'
  s.license        = 'MIT'
  s.author         = 'IOMoney'
  s.homepage       = 'https://github.com/phucx314/iomoney'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,swift}'
end
